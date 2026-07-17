FROM node:22-bookworm-slim

WORKDIR /app

# Copy package.json and install dependencies
COPY package*.json ./
RUN npm install

# Copy application files
COPY . .

EXPOSE 5173

# Run vite dev server exposing to network
CMD ["npm", "run", "dev", "--", "--host"]
