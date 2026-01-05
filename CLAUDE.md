# SMASH2.0 - TFP Quote PDF Generator

## Project Overview

SMASH2.0 is a quote PDF generator for **TFP (The Furniture Practice)**, a global furniture consultancy. The tool takes quote data and generates branded PDF proposals for clients.

## Tech Stack

- **Framework**: Next.js
- **UI Library**: React
- **Styling**: Tailwind CSS
- **PDF Generation**: (TBD - e.g., @react-pdf/renderer, puppeteer, or jspdf)

## Project Structure

```
SMASH2.0/
├── src/
│   ├── app/           # Next.js App Router pages
│   ├── components/    # React components
│   │   ├── pdf/       # PDF template components
│   │   └── ui/        # Reusable UI components
│   ├── lib/           # Utility functions and helpers
│   ├── types/         # TypeScript type definitions
│   └── styles/        # Global styles
├── public/            # Static assets (logos, fonts, images)
└── templates/         # PDF template configurations
```

## Key Features

- Quote data input and management
- Branded PDF proposal generation
- TFP corporate styling and branding
- Export and download functionality

## Development Commands

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run start    # Start production server
npm run lint     # Run ESLint
```

## Code Conventions

- Use TypeScript for all new files
- Follow React functional component patterns with hooks
- Use Tailwind CSS for styling (avoid inline styles)
- Keep components small and focused
- Place shared types in `src/types/`

## Environment Variables

Create a `.env.local` file for local development:

```
# Add environment variables as needed
```
