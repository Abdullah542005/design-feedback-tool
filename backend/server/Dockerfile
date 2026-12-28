FROM node:22-alpine
WORKDIR /app

# Install production dependencies
COPY package*.json ./
RUN npm ci --omit=dev

# Copy backend source code
COPY . .

EXPOSE 5000

# Adjust "index.js" if your entry file or package.json "start" script differs
CMD ["npm", "start"]
