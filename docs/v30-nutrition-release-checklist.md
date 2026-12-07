# Nutrition release gates
Keep EVOLVE_FOOD_SEARCH_ENABLED=false until all gates pass.
## Installation order
1. Review and apply diary migration 20261207103000.
2. Review and apply collections migration 20261207110000.
3. Review and apply member limits migration 20261207120000.
4. Deploy food search function with normalize.mjs and member budget enforcement.
## Required tests
- Run node tests/v30-food-calculations.test.mjs.
- Verify owner-only RLS with two members, anonymous, revoked consent, and admin.
- Verify five requests per minute, expiry, concurrent requests, provider budgets.
- Verify actual provider response units, missing values and production endpoints.
- Test search, custom entry, favourites, recipe logging, deletion, history and goals.
- Test mobile layout, camera denial, unsupported browsers, consent withdrawal and reacceptance.
- Verify privacy export and deletion cover diary, recipes, favourites, goals and budgets.
- Review provider attribution, licensing and privacy notice before enabling.
- Check existing meal planner, access codes, bookings and login regressions.
Do not merge to main or activate payments as part of this release preparation.
