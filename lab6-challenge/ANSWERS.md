`a` and `b` are not equal because they have different salts.
the first compare returns `true` and the second one `false`.
### Question 1
`compare` finds the salt inside the stored bcrypt hash.


I got 200 as a status
### Question 2
Without `await`, `bcrypt.compare()` returns a promise which is an object instead of the actual boolean result.And since object are truthy in javascript, the condition takes the password check as successful even if it is incorrect.

### Question 3
`Unknown email` ans `wrong password` must return the same response so that we won't give any sign to any attacker. Because otherwise, if we give any sign, he would discover which email addesses are registered and target them.

### Question 4
`Set-Cookie` contains "connect.sid","Path", "Expires", "HttpOnly" and "SameSite" as attributes. HttpOnly helps protect against XSS attacks by preventing JavaScript from accessing the cookie and SameSite helps protect against CSRF attacks by restricting cookies in cross-site requests.

`curl -b jar http://localhost:3000/api/auth/me` returns {"id":"u2","email":"fatou@events.dev","role":"student"}
`curl http://localhost:3000/api/auth/me` returns {"error":{"code":"UNAUTHENTICATED","message":"Please log in."}}
`curl -b jar -c jar -X POST http://localhost:3000/api/auth/logout` returns nothing
`curl -b jar http://localhost:3000/api/auth/me` returns {"error":{"code":"UNAUTHENTICATED","message":"Please log in."}}

### Question 5
After restarting the server,`/me` returns `401 UNAUTHENTICATED` because the in-memory session is lost. In real application, we can use a database backend to fix it.

### Question 6
`ownerId` comes from `req.user.id` helping to identify the current logged in user. It must never comes from req.body because in that way a user could manipulate it and pretends to be someone alse which is not secured.

### Question 7
`requireAuth` must come before `requireRole("admin")` because requireauth checks whether the user is logged in and requirerole checks whether the user is an admin.If we swap them, it can cause an error because authentication must happen firts before authorization.

### Question 8
`requireRole` alone cannot protect `DELETE` because its checks permissions based on role but cannot check event ownership.

### Question 9
The browser refuse `credentials: true` together with `origin: "*"` because it would let any website access the API using the user's credentials. That's why it requires a specific allowed origin.

### Question 10
The app itself, in Parts A–D, need **none** of them because Vite proxy handled teh requests and the browser did not see them as cross-origin.Therefore cors was not needed.

### Question 11
I got `404 Forbidden` as statuses 
Hiding buttons in React does not protect the API because users can send requests directly from the browser Console. The server must verify permissions to prevent unauthorized actions.
