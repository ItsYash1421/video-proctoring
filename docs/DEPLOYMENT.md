# Deployment Guide

## Prerequisites

- Node.js 18+ 
- MongoDB Atlas account or local MongoDB
- Git

## Local Development

1. **Clone and Install**
   ```bash
   git clone <repository-url>
   cd video-proctoring-system
   npm run install:all
   ```

2. **Environment Setup**
   ```bash
   # Backend
   cp backend/.env.example backend/.env
   # Update MongoDB URI in backend/.env
   
   # Frontend (if needed)
   cp frontend/.env.example frontend/.env
   ```

3. **Start Development**
   ```bash
   npm run dev
   ```
   - Frontend: http://10.183.82.185:8001
   - Backend: http://10.183.82.185:8000

## Production Deployment

### Backend (Node.js)

**Heroku:**
```bash
cd backend
heroku create proctoring-api
heroku config:set MONGODB_URI=your_mongodb_uri
heroku config:set NODE_ENV=production
git push heroku main
```

**Vercel:**
```bash
cd backend
vercel --prod
```

**Railway:**
```bash
cd backend
railway login
railway init
railway add
railway deploy
```

### Frontend (Next.js)

**Vercel:**
```bash
cd frontend
vercel --prod
```

**Netlify:**
```bash
cd frontend
npm run build
# Upload dist folder to Netlify
```

### Database (MongoDB)

**MongoDB Atlas:**
1. Create cluster at https://cloud.mongodb.com
2. Create database user
3. Whitelist IP addresses
4. Get connection string
5. Update environment variables

### Environment Variables

**Backend (.env):**
```
PORT=8000
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/proctoring
NODE_ENV=production
JWT_SECRET=your_secret_key
```

**Frontend (.env.local):**
```
NEXT_PUBLIC_API_URL=https://your-api-domain.com
```

## Docker Deployment

**Backend Dockerfile:**
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 8000
CMD ["npm", "start"]
```

**Frontend Dockerfile:**
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
EXPOSE 8001
CMD ["npm", "start"]
```

**Docker Compose:**
```yaml
version: '3.8'
services:
  backend:
    build: ./backend
    ports:
      - "8000:8000"
    environment:
      - MONGODB_URI=mongodb://mongo:27017/proctoring
    depends_on:
      - mongo
  
  frontend:
    build: ./frontend
    ports:
      - "8001:8001"
    depends_on:
      - backend
  
  mongo:
    image: mongo:5
    ports:
      - "27017:27017"
    volumes:
      - mongo_data:/data/db

volumes:
  mongo_data:
```

## Performance Optimization

1. **Enable compression**
2. **Use CDN for static assets**
3. **Implement caching**
4. **Optimize images**
5. **Use production builds**

## Security Considerations

1. **HTTPS only in production**
2. **CORS configuration**
3. **Rate limiting**
4. **Input validation**
5. **Environment variables security**
6. **Database security**

## Monitoring

1. **Application logs**
2. **Error tracking (Sentry)**
3. **Performance monitoring**
4. **Database monitoring**
5. **Uptime monitoring**