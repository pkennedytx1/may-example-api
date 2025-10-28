# may-example-api


npm install
npm start

# Docker Setup for Basic API with MongoDB

This project is now fully dockerized with Node.js and MongoDB containers.

## Prerequisites

- Docker Desktop installed and running
- Git

## Quick Start

1. **Start Docker Desktop** (if not already running)

2. **Build and start containers:**
   ```bash
   docker-compose up --build
   ```

   Or run in detached mode:
   ```bash
   docker-compose up -d --build
   ```

3. **Access the services:**
   - Express API: http://localhost:8001
   - GraphQL API: http://localhost:4001/graphql
   - MongoDB: localhost:27017

## Environment Variables

The following environment variables are configured in `docker-compose.yml`:

- `MONGODB_URI`: MongoDB connection string
- `JWT_SECRET`: Secret for JWT tokens
- `NODE_ENV`: Node environment (production)

## Default Users

The app will automatically create default users in MongoDB on first startup:
- Username: `alice`, Password: `123456`
- Username: `bob`, Password: `password`

## Testing the APIs

### Express REST API

**Login:**
```bash
curl -X POST http://localhost:8001/login \
  -H "Content-Type: application/json" \
  -d '{"username":"alice","password":"123456"}'
```

### GraphQL API

**Login:**
```bash
curl -X POST http://localhost:4001/graphql \
  -H "Content-Type: application/json" \
  -d '{"query":"mutation { login(username: \"alice\", password: \"123456\") { token user { id username } } }"}'
```

**Get current user (requires JWT token):**
```bash
curl -X POST http://localhost:4001/graphql \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{"query":"{ me { id username } }"}'
```

## Docker Commands

**View logs:**
```bash
docker-compose logs -f
```

**Stop containers:**
```bash
docker-compose down
```

**Stop and remove volumes (clean MongoDB data):**
```bash
docker-compose down -v
```

**Rebuild containers:**
```bash
docker-compose down
docker-compose up --build
```

## Local Development (without Docker)

If you want to run locally without Docker:

1. Make sure you have MongoDB running locally
2. Start the server:
   ```bash
   npm start
   ```

## Project Structure

```
basic_api/
├── Dockerfile              # Node.js container configuration
├── docker-compose.yml      # Multi-container setup
├── .dockerignore          # Files to ignore in Docker build
├── server.mjs             # Main application file
└── package.json           # Node.js dependencies
```

## Features

- ✅ Node.js 22 with Express
- ✅ Apollo Server with GraphQL
- ✅ MongoDB with persistent data
- ✅ JWT Authentication
- ✅ Docker Compose for easy setup
- ✅ Automatic user initialization

