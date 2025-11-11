# Use Node.js 22 LTS as base image
FROM node:22-slim

# Install build dependencies for native modules like bcrypt
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install --production

# Copy application files
COPY . .

# Expose ports
EXPOSE 8001 4001

# Set environment variables
ENV NODE_ENV=production

# Start the application
CMD ["node", "server.mjs"]

