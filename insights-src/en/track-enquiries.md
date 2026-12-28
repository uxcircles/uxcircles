---
title: "Is your website bringing in clients? How to count enquiries in Google Analytics"
description: "Page views don't tell you much. How to count WhatsApp clicks, phone clicks and form sends in Google Analytics 4, and what to check each month."
date: 2027-02-23
tags: [手機與聯絡, 健檢清單]
topic: 17
notion: https://app.notion.com/p/444b5cffdfd981638657c8d31395c3fa
---

Many firms pay for a website but can't say how many clients it brings. Google Analytics can show you, but only if you tell it what counts. Page views alone don't tell you much. What matters is how many people try to contact you.

![A report with only page views next to one counting WhatsApp clicks, phone clicks and form sends.](/insights/img/track-enquiries-en-1.webp)

## Decide what counts as an enquiry

For most small firms, there are three actions worth counting:

- <b>WhatsApp clicks:</b> someone taps your WhatsApp button
- <b>Phone clicks:</b> someone taps your phone number on a mobile
- <b>Form sends:</b> someone sends your contact form

In Google Analytics 4 these are called "key events". Once they are set up, you can see how many enquiries each page, channel and month brings.

## How to set them up

1. <b>Check that enhanced measurement is on</b> in your GA4 data stream. It records clicks on links that leave your site, including WhatsApp links.
2. <b>Create events for WhatsApp and phone clicks.</b> In GA4, make a new event from "click" where the link contains "wa.me" (WhatsApp) or "tel:" (phone).
3. <b>Track form sends.</b> The simplest way is a thank-you page after the form, and an event when someone reaches it.
4. <b>Mark them as key events,</b> so they appear in your reports.
5. <b>Test them.</b> Tap your own buttons and check the Realtime report.

If this sounds technical, your web designer can set it up in under an hour.

## Know where enquiries come from

- Add tracking tags (UTM) to the website link on your Google Business Profile, so you can see how many enquiries come from Maps.
- Do the same for links in social posts and email signatures.

## What to look at each month

- How many enquiries, compared with last month
- Which pages people were on before they got in touch
- Which channels bring enquiries: Google search, Maps, social media or direct visits
- Whether mobile or desktop brings more enquiries

## Respect privacy

In the UK, analytics cookies need the visitor's consent. Use a cookie banner that lets visitors say no, and set up GA4's consent mode so it respects their choice.

## A five-minute check

- [ ] Do you know how many WhatsApp clicks your site had last month?
- [ ] Are phone clicks and form sends counted too?
- [ ] Have you tested each one in the Realtime report?
- [ ] Does your Google Business Profile link have tracking tags?
- [ ] Does your cookie banner let visitors say no?
