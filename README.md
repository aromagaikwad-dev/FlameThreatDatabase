# Flame Threat Database — React + MongoDB + Mapbox starter

A multi-page starter for the fictional Flame Threat Database project.

## Included
- React + Vite frontend with Dashboard, Villain Directory, Add/Edit form, and Threat Map pages.
- Express API with create, read, update, delete endpoints.
- MongoDB/Mongoose data model.
- Mapbox GL map with threat-coloured markers.
- Responsive dark dashboard UI.

## Requirements
Install Node.js (LTS) and npm.

## 1. Install packages
Open a terminal in this project folder:

```bash
npm install
npm run install:all
```

## 2. Configure MongoDB
1. Create a free MongoDB Atlas cluster.
2. Create a database user and allow your development IP in Network Access.
3. Copy `server/.env.example` to `server/.env`.
4. Put your Atlas connection string in `MONGODB_URI`.
5. Replace `YOUR_USERNAME`, `YOUR_PASSWORD`, and `YOUR_CLUSTER`.
6. Keep `.env` private. Do not upload it to GitHub.

If MongoDB is not configured, the API will start but database requests will fail.

## 3. Configure Mapbox
1. Create a Mapbox account and a public access token.
2. Copy `client/.env.example` to `client/.env`.
3. Put the public token in `VITE_MAPBOX_TOKEN`.
4. Mapbox public tokens are intended for browser use; restrict the token to your site when deploying.

## 4. Run the project
From the root folder:

```bash
npm run dev
```

Frontend: http://localhost:5173  
Backend health check: http://localhost:5000/api/health

## 5. Add a record and see it on the map
- Open Add Villain and enter a name, ability and threat level.
- Enter both latitude and longitude to place a marker on the map.
- The map starts centred on India.
- Coordinates are optional. Without coordinates, the record still appears in the directory.

## API endpoints
- `GET /api/villains`
- `POST /api/villains`
- `PUT /api/villains/:id`
- `DELETE /api/villains/:id`

## Important notes
- This is a starter implementation, not a production-ready system.
- No login/authentication or role permissions are implemented yet.
- Mapbox geocoding/search is not implemented; for this version, coordinates are entered manually.
- Dashboard “Active Threats” means High + Critical classifications, matching the initial project definition.
- For deployment, host the React frontend and Express backend separately (or use a platform that supports both), configure environment variables, and update CORS/API URL for the deployed frontend.
- Do not put MongoDB credentials or private secrets in frontend code or GitHub.
