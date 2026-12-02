# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Virtual assistants (VA) looking for job opportunities and connecting with other registered VAs. One site owner is the administrator who publishes job offers.

## Product Purpose

OFM VA (Assistant Virtuel) helps VAs find job offers associated with social networks, connect with friends who are already registered, and communicate privately or publicly.

## Positioning

A community job space where the administrator curates and publishes offers, while VAs search, connect, and communicate.

## Operating Context

Users register or sign in with email, Google, or Discord. Email/password signups require a six-digit confirmation code sent to the user's email. After sign-in, users should reach a dashboard with offer filters, a personal profile, and settings. VAs can add registered friends and use private or public chat. The administrator has a personal dashboard for publishing offers and selecting the associated social network.

## Capabilities and Constraints

- Only the administrator publishes job offers.
- VAs can browse/filter offers, manage their own profiles, add registered friends, and communicate privately or publicly.
- Member display names and profile photos are visible in community lists; personal introductions, locations, and portfolio links are private to each member.
- The administrator can upload or remove the shared site logo from the member admin area.
- The administrator can view aggregate counts of recently active members by estimated connection country; raw IP addresses are not stored by OFM VA.
- Published offers show complete descriptions, accept up to three social networks or the Chatteur role, and display unique member views.
- Members can attach photos to public or private messages, edit their own message text, and remove their own messages.
- The social login providers are Google (Gmail) and Discord.
- Email signup requires confirmation through a six-digit email code; OAuth users are verified through their provider.
- Offers, profiles, friendships, and messages are intended to use live Supabase data with row-level access policies.
- The administrator account email is configured privately during Supabase setup; it must not be committed to this public repository.
- Initial offer categories use common social networks and can be extended in the application.
- The owner can provide the final OFM VA logo later through the admin area; keep an empty outlined logo slot until then.
- Google and Discord OAuth credentials, the email confirmation template and SMTP delivery settings, and the database schema require owner-side Supabase configuration.
- GitHub Pages hosts the static frontend; Supabase provides authentication and any configured application data.

## Brand Commitments

Keep the name OFM VA. Use an original Dot-Grid Minimalism interface: a very dark navy, regularly spaced micro-dot texture, precise blue-slate borders, and a restrained electric-blue accent across the full site. Keep a text wordmark until the owner supplies the logo.

## Evidence on Hand

No verified job offers, user profiles, social-network logo assets, or community messages are available yet. Do not invent real opportunities, users, or activity.

## Product Principles

- Offers are published only by the administrator.
- Keep account access and user-owned profile information private.
- Make offers and community actions easy to find from the signed-in dashboard.
- Use empty states until real offers, friends, and messages exist.
