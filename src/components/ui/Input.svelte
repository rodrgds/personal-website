<script lang="ts">
  export let value: any;
  export let type = "text";
  export let placeholder = "";
  export let id = "";
  export let min: number | string | undefined = undefined;
  export let step: number | string | undefined = undefined;

  // Allow extra props
  let clazz = "";
  export { clazz as class };
</script>

<input
  {type}
  {id}
  {placeholder}
  {min}
  {step}
  class="input-base {clazz}"
  bind:value
  on:input
  {...$$restProps}
/>

<style>
  .input-base {
    display: block;
    width: 100%;
    padding: 0.625rem 0.875rem;
    font-size: 0.95rem;
    line-height: 1.5;
    color: CanvasText;
    background-color: color-mix(in srgb, CanvasText 6%, Canvas);
    border: 1px solid color-mix(in srgb, CanvasText 25%, transparent);
    border-radius: 0;
    transition:
      border-color 0.16s ease,
      background-color 0.16s ease;
    font-family: inherit;
  }

  .input-base:focus {
    border-color: LinkText;
    outline: none;
    background-color: Canvas;
  }

  .input-base::placeholder {
    color: GrayText;
    opacity: 0.7;
  }
</style>
