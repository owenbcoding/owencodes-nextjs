# Deployment Checklist

Use this checklist before deploying the portfolio.

- [ ] Confirm the site content is ready for production.
- [x] Improve the projects page based on portfolio feedback:
  - [ ] Fix cropped project visuals and check the page across browsers and screen sizes.
  - [ ] Connect technologies to the projects where they were used, rather than emphasizing a standalone list of technologies.
  - [ ] Put delivered projects, their outcomes, and the personal passions behind them at the center of the page.
  - [ ] Review the page's overall presentation for a cohesive, intentional feel.
- [ ] Run `npm install` if dependencies changed.
- [ ] Run `npm run lint` and fix any reported issues.
- [ ] Run `npm run build` and confirm the production build succeeds.
- [ ] Check that images, links, and navigation work locally.
- [ ] Verify any required environment variables are set in Vercel.
- [ ] Confirm Vercel is only auto-deploying the `master` branch.
- [ ] Merge or push the final release commit to `master`.
