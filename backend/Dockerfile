FROM node:22-bookworm-slim

WORKDIR /app

# Copy package.json and install dependencies
RUN apt-get update -y && apt-get install -y openssl
COPY package*.json ./
RUN npm install

# Copy application files
COPY . .

# Generate Prisma client
RUN npx prisma generate

EXPOSE 3001

CMD ["npm", "run", "dev"]
