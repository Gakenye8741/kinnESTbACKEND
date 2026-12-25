# Cousins Corner: Build Checklist

For each feature, build in this order: **validator → service → controller → routes → test**.

## 0. Auth (written, now confirm it works)
- [x] Schema, service, validator, controller, middleware and routes
- [ ] Set `DATABASE_URL`, `OTP_SECRET` and `NODE_ENV` in `.env`, and add `.env` to `.gitignore`
- [ ] Run `npx drizzle-kit generate`, review the SQL, then `npx drizzle-kit migrate`
- [ ] Create the first admin with a one-time script
- [ ] Test invite, signup, login, `/me`, logout and password reset
- [ ] Test that wrong codes lock after 5 tries and members cannot use admin routes

## 1. App foundation
- [ ] Set up `express.json()`, `cookieParser()` and the auth routes
- [ ] Add one error handler and a 404 response
- [ ] Add `helmet`, and CORS limited to your frontend's address
- [ ] Commit to a private GitHub repository

## 2. Members
- [ ] List cousins, view a profile, show upcoming birthdays
- [ ] Family links and emergency contacts
- [ ] Limit what parents can see

## 3. Secret Santa and wishlists
- [ ] Create a Santa activity and choose who takes part (cousins only)
- [ ] Add, edit and delete wishes
- [ ] Draw once using `santa.ts` and save inside a transaction
- [ ] Each cousin sees only their own match
- [ ] Anonymous hints that never reveal the Santa

## 4. Feed
- [ ] Posts, comments and likes
- [ ] Choose photo storage and set file size and type limits
- [ ] Albums, stories that expire, and the parents' visibility switch

## 5. Chat
- [ ] Group and direct conversations
- [ ] Only people in a chat can read or send
- [ ] Add live messaging (for example Socket.IO) after basic messaging works

## 6. Money
- [ ] Funds and contributions with M-Pesa codes
- [ ] Only the treasurer confirms payments, and not their own without a second person
- [ ] Expenses, receipts and two different approvers
- [ ] Add an audit log table for every money change
- [ ] Parents see totals and their own payments only

## 7. Events and leadership
- [ ] Activities, RSVPs, transport and who brings what
- [ ] Polls, meetings, minutes, attendance and action items

## 8. Extras
- [ ] Skills, goals, time capsule, playlist, suggestions, support requests and reminders

## 9. Frontend
Build each screen as soon as its backend works.
- [ ] Login and signup, then Home, Santa, Chat, Money and Events
- [ ] Check it on a small phone and on slow data

## 10. Launch
- [ ] Deploy the database and backend with HTTPS
- [ ] Turn on backups and test restoring one
- [ ] Test with 2 or 3 cousins, fix problems, then invite everyone