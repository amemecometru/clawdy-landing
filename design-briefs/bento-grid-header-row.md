---
name:api-header-reference-row (custom-header-row.md)
description:a bento header row w/ custom effects
Coding Agents Notes:
---

const styleId = 'bento-custom-styles';
let styleTag = document.getElementById(styleId);
if (!styleTag) {
  styleTag = document.createElement('style');
  styleTag.id = styleId;
  document.head.appendChild(styleTag);
}

// Define the custom styles including the hover state
styleTag.textContent = `
  .api-reference-header-row.api-reference-header-row--portal {
    border-radius: 0 !important;
    transition: transform 500ms ease-out, box-shadow 500ms ease-out !important;
    overflow: hidden;
    cursor: pointer;
  }

  .api-reference-header-row.api-reference-header-row--portal:hover {
    transform: translateY(-4px);
    box-shadow: 0 12px 24px rgba(0, 0, 0, 0.4);
  }

  /* The "hermit" illustration illumination / gradient */
  .api-reference-header__deco {
    background: linear-gradient(135deg, #1a1a1a 0%, #8c7851 50%, #c0c0c0 100%) !important;
    mix-blend-mode: screen;
    opacity: 0.6;
    transition: opacity 500ms ease-out, transform 500ms ease-out !important;
  }

  .api-reference-header-row.api-reference-header-row--portal:hover .api-reference-header__deco {
    opacity: 1;
    transform: scale(1.05) rotate(2deg);
  }

  /* Adjusting the images to look like geometry being illuminated */
  .api-reference-header__deco-img {
    filter: grayscale(1) brightness(1.5) contrast(1.2);
    mix-blend-mode: overlay;
  }
`;

const data = { success: true };


