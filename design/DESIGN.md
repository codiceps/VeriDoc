---
name: Academic Governance System
colors:
  surface: '#f8f9fa'
  surface-dim: '#d9dadb'
  surface-bright: '#f8f9fa'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f4f5'
  surface-container: '#edeeef'
  surface-container-high: '#e7e8e9'
  surface-container-highest: '#e1e3e4'
  on-surface: '#191c1d'
  on-surface-variant: '#434654'
  inverse-surface: '#2e3132'
  inverse-on-surface: '#f0f1f2'
  outline: '#737686'
  outline-variant: '#c3c5d7'
  surface-tint: '#1353d8'
  primary: '#003fb1'
  on-primary: '#ffffff'
  primary-container: '#1a56db'
  on-primary-container: '#d4dcff'
  inverse-primary: '#b5c4ff'
  secondary: '#0057c0'
  on-secondary: '#ffffff'
  secondary-container: '#2470e4'
  on-secondary-container: '#fefcff'
  tertiary: '#474a4d'
  on-tertiary: '#ffffff'
  tertiary-container: '#5f6265'
  on-tertiary-container: '#dbdee1'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dbe1ff'
  primary-fixed-dim: '#b5c4ff'
  on-primary-fixed: '#00174d'
  on-primary-fixed-variant: '#003dab'
  secondary-fixed: '#d8e2ff'
  secondary-fixed-dim: '#aec6ff'
  on-secondary-fixed: '#001a42'
  on-secondary-fixed-variant: '#004396'
  tertiary-fixed: '#e0e2e6'
  tertiary-fixed-dim: '#c4c7ca'
  on-tertiary-fixed: '#191c1f'
  on-tertiary-fixed-variant: '#44474a'
  background: '#f8f9fa'
  on-background: '#191c1d'
  surface-variant: '#e1e3e4'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-sm:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  title-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  container-margin: 2rem
  gutter: 1.5rem
  sidebar-width: 280px
  header-height: 64px
  unit-xs: 0.25rem
  unit-sm: 0.5rem
  unit-md: 1rem
  unit-lg: 1.5rem
  unit-xl: 2.5rem
---

## Brand & Style

The design system is engineered for the high-stakes environment of academic administration, where clarity, authority, and efficiency are paramount. The system targets university registrars, faculty members, and administrative staff who manage high volumes of formal correspondence and documentation. 

The visual style is **Corporate / Modern**, prioritizing a systematic and reliable interface. It utilizes a clean, high-contrast aesthetic to reduce cognitive load during long periods of data entry and review. The emotional response should be one of "structured calm"—providing the user with a sense of order through generous whitespace, a disciplined color palette, and a clear information hierarchy.

## Colors

This design system utilizes a palette of **Professional Academic Blue** to instill a sense of institutional trust. 

- **Primary (#1A56DB):** Used for key actions, active navigation states, and primary brand elements.
- **Secondary (#3F83F8):** Used for accent elements, supporting actions, and interactive hover states.
- **Neutral / Background (#F9FAFB):** Provides a soft, low-glare canvas for the application, reducing eye strain.
- **Surface (#FFFFFF):** Used for cards, tables, and input fields to create a clear "layer" above the neutral background.
- **Status Colors:** Semantic colors (Success, Warning, Error) are essential for the mail tracking logic (e.g., "Pending," "Signed," "Rejected").

## Typography

The design system uses **Inter** exclusively to leverage its exceptional legibility in data-heavy environments. The typeface's tall x-height and systematic weight distribution ensure that technical academic terms and long mail titles remain readable at smaller sizes.

- **Weight Usage:** Bold (700) is reserved for page titles; Semibold (600) is used for section headers and table column titles; Medium (500) is used for labels and buttons; Regular (400) is for body text and descriptive content.
- **Scaling:** For mobile devices, `display-lg` should scale down to `headline-lg` proportions to maintain visual balance within narrower viewports.

## Layout & Spacing

The design system employs a **Fixed Grid** approach for internal content within a flexible sidebar-and-header framework.

- **Dashboard Layout:** A persistent 280px sidebar on the left contains primary navigation. The top header remains fixed at 64px, housing search and profile functions.
- **Grid System:** A 12-column grid is used for the main content area. Statistics cards typically span 3 columns (4 cards per row), while primary data tables span the full 12 columns.
- **Responsive Behavior:** 
  - **Desktop (>1024px):** Sidebar is expanded; 32px margins.
  - **Tablet (768px - 1023px):** Sidebar collapses to icons only; 24px margins.
  - **Mobile (<767px):** Sidebar becomes a hidden drawer; 16px margins; all cards stack vertically.

## Elevation & Depth

This design system uses **Tonal Layers** combined with **Ambient Shadows** to create a structured hierarchy. The base background is the light gray neutral, which sets a foundation for white surfaces to "pop."

- **Level 0 (Base):** Neutral background (#F9FAFB).
- **Level 1 (Cards/Tables):** White (#FFFFFF) with `shadow-sm` (0 1px 2px 0 rgba(0, 0, 0, 0.05)). This is the primary work surface.
- **Level 2 (Hover/Active):** White (#FFFFFF) with `shadow-md` (0 4px 6px -1px rgba(0, 0, 0, 0.1)). Used when a user interacts with a mail card or a statistical module.
- **Level 3 (Modals/Overlays):** White (#FFFFFF) with `shadow-lg`. These should be paired with a subtle dark overlay (20% opacity) on the layers below to focus the user on the task (e.g., "Compose New Mail").

## Shapes

The shape language is consistently **Rounded**, using a 0.75rem (12px) radius as the standard. This softens the formal nature of academic administration, making the software feel modern and user-friendly.

- **Standard (0.5rem):** Used for inputs and smaller buttons.
- **Large (1rem):** Used for the primary container cards and statistics modules.
- **Full (Pill):** Used exclusively for status badges (e.g., "In Review") and notification counters to distinguish them from interactive buttons.

## Components

### Buttons
- **Primary:** Filled Blue (#1A56DB) with white text. 12px roundedness.
- **Secondary:** Outlined Blue (#1A56DB) with a subtle light-blue hover state.
- **Ghost:** No border or fill, primary blue text. Used for "Cancel" or "Secondary" navigation.

### Data Tables
- Header row has a subtle gray background (#F3F4F6) with `label-sm` (bold, uppercase) text.
- Row hover states use the `neutral_color_hex` to highlight the current line.
- Text within cells uses `body-md`.

### Status Badges
- Small, pill-shaped indicators.
- **Draft:** Gray background, dark gray text.
- **Pending:** Amber background, dark amber text.
- **Approved:** Green background, dark green text.

### Inputs
- Height: 42px. 
- Border: 1px solid #E5E7EB. 
- Focus State: 2px solid #3F83F8 with a subtle glow (ring).

### Summary Statistics Cards
- Elevated white cards containing a large `headline-lg` numeric value, a `label-md` title, and an icon colored in Primary Blue to indicate the category.