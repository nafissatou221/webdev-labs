# Lab 6 Challenge – JWT Authentication

## Overview
This project implements JWT-based authentication for the Campus Events application.

## Authentication
- Users can register and log in with their email and password.
- Passwords are hashed using bcrypt.
- The server generates a JWT access token that expires after 15 minutes.
- The client stores the access token in memory.
- Protected requests send the token using the Authorization Bearer header.

## Refresh Tokens
- Refresh tokens are stored in HttpOnly cookies.
- Refresh tokens are stored server-side.
- Each refresh request generates a new access token and rotates the refresh token.
- Logout invalidates the refresh token and clears the cookie.

## Authorization
- Authenticated users can create events.
- Users can delete their own events.
- Admins can delete any event and access the admin users route.
- Unauthorized requests receive appropriate HTTP status codes.

## Technologies
- React
- Express
- JSON Web Tokens (JWT)
- bcryptjs
- cookie-parser