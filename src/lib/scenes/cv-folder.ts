// The CV link's scene (src/lib/scenes.ts): a pointer grabs the CV's PDF,
// carries it over and drops it into a folder named "worthy candidates",
// which takes it with a bounce and a +1, and a "1:1 scheduled" note pops
// up. The motion is all CSS (cv-folder.css); this only draws the stage.
import "./cv-folder.css";

const html = String.raw;

export function cvFolder(): HTMLElement {
  const stage = document.createElement("div");
  stage.className = "scene-cv";
  // Flat on purpose: the PDF passes between the folder's back and front,
  // which only works when all three stack in the same layer.
  stage.innerHTML = html`
    <span class="scene-cv__back"></span>
    <div class="scene-cv__doc">
      <span class="scene-cv__lines"><i></i><i></i><i></i><i></i></span>
      <b class="scene-cv__tag">PDF</b>
    </div>
    <span class="scene-cv__front"></span>
    <span class="scene-cv__badge">+1</span>
    <span class="scene-cv__file">cv.pdf</span>
    <span class="scene-cv__name">worthy candidates</span>
    <svg class="scene-cv__cursor" viewBox="0 0 16 22" aria-hidden="true">
      <path d="M1 1v17l4.4-4.1 3 6.6 2.9-1.3-3-6.5H14z" />
    </svg>
    <span class="scene-cv__note">
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <rect x="2" y="3" width="12" height="11" rx="2" />
        <path d="M2 7h12M5.5 1.5v3M10.5 1.5v3" />
      </svg>
      1:1 scheduled
    </span>
  `;
  return stage;
}
