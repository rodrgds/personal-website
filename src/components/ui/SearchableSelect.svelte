<script lang="ts">
  import { ChevronDownIcon } from "heroicons-svelte/24/outline";
  import { createEventDispatcher } from "svelte";
  import Label from "./Label.svelte";
  import Input from "./Input.svelte";

  export let id: string;
  export let label: string | undefined = undefined;
  export let value: string | number;
  export let options: { value: string | number; label: string }[] = [];
  export let placeholder = "Select...";
  export let disabled = false;

  const dispatch = createEventDispatcher();

  let isOpen = false;
  let searchQuery = "";
  let container: HTMLDivElement;

  $: selectedOption = options.find((o) => o.value === value);
  $: filteredOptions = options
    .filter((o) => o.label.toLowerCase().includes(searchQuery.toLowerCase()))
    .slice(0, 100); // Limit results for performance

  function toggle() {
    if (disabled) return;
    isOpen = !isOpen;
    if (isOpen) {
      searchQuery = "";
      // Focus input on open
      setTimeout(() => {
        const input = container?.querySelector("input");
        input?.focus();
      }, 50);
    }
  }

  function select(option: { value: string | number; label: string }) {
    value = option.value;
    isOpen = false;
    dispatch("change", { value });
  }

  function handleOutsideClick(event: MouseEvent) {
    if (isOpen && container && event.target instanceof Node && !container.contains(event.target)) {
      isOpen = false;
    }
  }
</script>

<svelte:window on:click={handleOutsideClick} />

<div class="searchable-select-container" bind:this={container}>
  {#if label}
    <Label forId={id}>{label}</Label>
  {/if}

  <div
    class="trigger {isOpen ? 'open' : ''} {disabled ? 'disabled' : ''}"
    on:click={toggle}
    role="button"
    tabindex="0"
    on:keydown={(e) => e.key === "Enter" && toggle()}
  >
    <span class="selected-label">
      {selectedOption ? selectedOption.label : placeholder}
    </span>
    <ChevronDownIcon class="chevron" />
  </div>

  {#if isOpen}
    <div class="dropdown">
      <div class="search-box">
        <input
          type="text"
          placeholder="Search..."
          bind:value={searchQuery}
          on:click|stopPropagation
        />
      </div>
      <div class="options-list">
        {#each filteredOptions as option}
          <div
            class="option {option.value === value ? 'selected' : ''}"
            on:click={() => select(option)}
            role="button"
            tabindex="0"
            on:keydown={(e) => e.key === "Enter" && select(option)}
          >
            {option.label}
          </div>
        {/each}
        {#if filteredOptions.length === 0}
          <div class="no-results">No results found</div>
        {/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .searchable-select-container {
    position: relative;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .trigger {
    width: 100%;
    padding: 0.5rem;
    border-radius: 0;
    border: 1px solid color-mix(in srgb, CanvasText 25%, transparent);
    background-color: color-mix(in srgb, CanvasText 6%, Canvas);
    color: CanvasText;
    font-size: 0.875rem;
    display: flex;
    justify-content: space-between;
    align-items: center;
    cursor: pointer;
    user-select: none;
  }

  .trigger.disabled {
    opacity: 0.6;
    cursor: not-allowed;
    background-color: color-mix(in srgb, CanvasText 10%, Canvas);
  }

  :global(.chevron) {
    width: 0.9rem;
    height: 0.9rem;
    opacity: 0.5;
  }

  .dropdown {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    margin-top: 4px;
    background: Canvas;
    border: 1px solid color-mix(in srgb, CanvasText 25%, transparent);
    border-radius: 0;
    z-index: 50;
    overflow: hidden;
  }

  .search-box {
    padding: 0.5rem;
    border-bottom: 1px solid color-mix(in srgb, CanvasText 25%, transparent);
  }

  .search-box input {
    width: 100%;
    padding: 0.25rem 0.5rem;
    border: 1px solid color-mix(in srgb, CanvasText 25%, transparent);
    border-radius: 0;
    font-size: 0.875rem;
    background: transparent;
    color: CanvasText;
  }

  .search-box input:focus {
    outline: none;
    border-color: LinkText;
  }

  .options-list {
    max-height: 200px;
    overflow-y: auto;
  }

  .option {
    padding: 0.5rem;
    font-size: 0.875rem;
    cursor: pointer;
    color: CanvasText;
  }

  .option:hover {
    background-color: color-mix(in srgb, CanvasText 6%, Canvas);
  }

  .option.selected {
    background-color: color-mix(in srgb, CanvasText 6%, Canvas);
    color: LinkText;
    font-weight: 500;
  }

  .no-results {
    padding: 0.75rem;
    text-align: center;
    color: GrayText;
    font-size: 0.875rem;
  }

</style>
