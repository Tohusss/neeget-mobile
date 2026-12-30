# Neeget Mobile

[![CI](https://github.com/Tohusss/neeget-mobile/actions/workflows/ci.yml/badge.svg)](https://github.com/Tohusss/neeget-mobile/actions/workflows/ci.yml)

A Flutter app for the Neeget service marketplace. Customers find and book nearby workers, and workers manage their jobs. It is backed by a NestJS API, Firebase and Redis.

## Features

- Email and password login with customer and worker roles
- Worker profiles with category, hourly rate and service area
- Provider search on Google Maps, sorted by distance
- Booking flow: request, accept, start, complete or cancel
- Chat between customer and worker on each booking
- Ratings and reports

## Tech stack

| Layer | Technology |
| --- | --- |
| Mobile | Flutter, Dart, Google Maps |
| API | NestJS, TypeScript |
| Auth and data | Firebase Authentication, Cloud Firestore |
| Cache | Redis (optional) |

## How it works

```mermaid
flowchart LR
  App[Flutter app] -->|requests and writes| API[NestJS API]
  App -->|reads own bookings and chat| FS[(Firestore)]
  API --> FS
  API -->|provider list cache| R[(Redis)]
```

Firestore rules block all direct writes from the app. The API checks the user's token, role and booking ownership before it changes any data.

## Getting started

You need Flutter 3.47+, Node.js 24.12+, Docker and a Firebase project.

```powershell
git clone https://github.com/Tohusss/neeget-mobile.git
cd neeget-mobile
docker compose up -d redis

cd backend
Copy-Item .env.example .env   # then add your Firebase details
npm install
npm run dev
```

In a second terminal:

```powershell
cd neeget-mobile/mobile
flutter pub get
flutter run --dart-define=API_BASE=http://10.0.2.2:3000/v1
```

Firebase, Google Maps and emulator setup is in [docs/SETUP.md](docs/SETUP.md).

## Tests

```powershell
cd backend
npm test

cd ../mobile
flutter test
```

CI runs both test suites and `flutter analyze` on every push to `main` and every pull request.

## Project status

This is an MVP. Payments, push notifications and an admin panel are not included yet, and workers are approved manually in Firestore.

## Related

[Neeget](https://github.com/Tohusss/Neeget): the web marketplace and admin workspace.

## Author

**Tauhidul Islam** · [@Tohusss](https://github.com/Tohusss)
