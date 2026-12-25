# Shift & Tip Tracker

A small React + TypeScript app for logging bartending shifts and seeing the week add up. Built from my own airport-bar shifts — AM is usually 5:45am–1pm, PM is 1pm–9pm, but any start and end time works.

![Shift & Tip Tracker screenshot](screenshot.png)

[Try the live demo](https://viky-b000.github.io/shift-tip-tracker/)

## What it does

- A working form: date, start time, end time, sales, cash tips, card tips — hours are worked out from the times you pick
- Weekly totals: shifts, hours, sales, cash and card tips, total tips, tips per hour, average tips per shift
- A list of the week's shifts, with delete
- Entries are saved in the browser (localStorage), so they survive a refresh

## Sample data

The first time it loads, it shows three clearly labeled sample shifts so you can see how it works. They are not real shifts — use **Clear sample data** in the app to remove them, then add your own.

## Run it

```bash
npm install
npm run dev
```

## Build it

```bash
npm run build
```

Built with React, TypeScript and Vite. No backend, no account, no data leaves the browser.
