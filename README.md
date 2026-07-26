# Starry-Wrap

Production-ready inventory and business management system for products, stock, customers, and admin operations.

## Current Structure

- `client/` - React + TypeScript frontend
- `server/` - Express.js + TypeScript REST API
- `docs/` - Architecture, API, and deployment documentation
- `prisma/` - Prisma schema and database migrations
- `uploads/` - Local development upload storage

## Planned Internal Layout

- `client/src/app` - App shell and routes
- `client/src/components` - Reusable UI components
- `client/src/features` - Feature-specific modules
- `client/src/hooks` - Shared React hooks
- `client/src/lib` - Client utilities and helpers
- `client/src/styles` - Global styles and Tailwind-related assets
- `client/src/types` - Shared frontend types

- `server/src/application` - Use cases and DTOs
- `server/src/domain` - Core entities, repositories, services, and value objects
- `server/src/infrastructure` - Database, repositories, services, and file handling
- `server/src/interfaces` - Controllers, routes, middleware, and validators
- `server/src/config` - Environment and application configuration
- `server/src/shared` - Shared errors and utilities

## Next Step

1. Add the client and server package/tooling files.
2. Wire Prisma, PostgreSQL, and the environment configuration.
3. Start the auth and product modules on top of this structure.
