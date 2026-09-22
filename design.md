# My Journey - Design System

## Core Identity
- **Name**: My Journey
- **Purpose**: A personal diary and life-organization dashboard.
- **Vibe**: Calm, warm, modern, and highly organized.

## Typography
- **Primary Font**: Inter (Sans-serif) - Used for all body text, UI elements, labels, and buttons. Clean and highly legible.
- **Heading Font**: Playfair Display (Serif) - Used for main section titles and the logo. Adds an elegant, journal-like, personalized feel.

## Color Palette
The application uses CSS variables and fully supports seamless Light and Dark modes.

### Brand Accents
- **Accent Primary**: `#5B7FFF` (Soft Royal Blue) - Used for primary buttons, active navigation states, highlights, and focus rings.
- **Accent Success**: `#4CAF50` (Green) - Used for completed tasks and habit streaks.
- **Accent Warning**: `#FF9800` (Orange) - Used for paused goals and medium priority markers.
- **Accent Danger**: `#FF5252` (Red) - Used for destructive actions and high priority markers.

### Light Mode Theme
- **Background Primary**: `#F8F9FA` (Main body background)
- **Background Secondary**: `#FFFFFF` (Cards, Sidebar, Modals)
- **Background Tertiary**: `#F1F3F5` (Hover states, input backgrounds)
- **Text Primary**: `#111827` (Headings, primary body text)
- **Text Secondary**: `#4B5563` (Subtitles, muted text)

### Dark Mode Theme
- **Background Primary**: `#121212` (Main body background)
- **Background Secondary**: `#1E1E1E` (Cards, Sidebar, Modals)
- **Background Tertiary**: `#2D2D2D` (Hover states, input backgrounds)
- **Text Primary**: `#F9FAFB` (Headings, primary body text)
- **Text Secondary**: `#9CA3AF` (Subtitles, muted text)

## Brain Dump Specifics
Brain Dump cards utilize fixed pastel background colors regardless of theme to simulate physical sticky notes.
- **Colors**: `#FFF9C4`, `#B3E5FC`, `#C8E6C9`, `#F8BBD0`, `#E1BEE7`, `#FFE0B2`
- **Text Constraint**: Text inside these cards must ALWAYS be forced dark (`#1a1a1a`) to remain readable against the pastel backgrounds in dark mode.

## Component Guidelines

### Cards
- **Border Radius**: `12px` (`--radius-md`).
- **Styling**: `1px solid var(--border)` with a subtle drop shadow (`--shadow-sm`).
- **Interaction**: Cards lift on hover (`transform: translateY(-2px)`) and increase shadow intensity (`--shadow-md`).

### Buttons
- **Border Radius**: `8px` (`--radius-sm`).
- **Primary**: Solid fill (`--accent-primary`), white text.
- **Secondary**: Transparent background, `1px solid var(--border)`, `--text-primary` text color.

### Form Inputs
- **Styling**: Rounded rectangles (`8px`), clear borders.
- **Focus State**: `border-color: var(--accent-primary)` with a soft blue focus ring: `box-shadow: 0 0 0 3px rgba(91,127,255,0.2)`.

### Layout & Grids
- **Sidebar**: Fixed width, uses Lucide icons. Collapses to icon-only view on smaller desktop viewports.
- **Grids**: Use CSS Grid with `repeat(auto-fill, minmax(280px, 1fr))` for standard cards (Goals, Tasks, Journal).
- **Masonry**: Use CSS `columns: 3 280px;` for Brain Dump to allow variable height masonry layout.

## Mobile Layout Guidelines (To Be Implemented)
- The sidebar should completely hide off-screen (transform: translateX(-100%)) and be accessible via a hamburger menu overlay.
- All multi-column grids and masonry layouts must collapse into a single `1fr` column layout.
- Main content padding should be reduced from `2rem 3rem` to a tighter `1rem`.
- Modals should span 90% to 100% of the screen width with fixed scrolling.
