# Media launch checklist
Install only after checking existing schema: v30-media-articles.sql, v30-media-playback.sql, v30-media-featured.sql, v30-media-scheduling.sql in that order. Test two members, administrator MFA, unpublished and future scheduled articles, signed media access, bookmarks and playback isolation. Do not publish main without owner approval.

## Initial editorial queue (ideas, not published)
- Magazine: building a sustainable routine; balanced meals; beginner strength; rest and recovery; reflective journaling; setting realistic goals.
- TV: movement demonstrations; beginner mobility; meal preparation; planner walkthrough.
- Audio: welcome to Evolution; morning reflection; guided quiet rest; interviews with approved contributors.
- Vault: weekly planner; grocery checklist; habit reflection worksheet.
Use original or licensed content, captions/transcripts, accessible descriptions, qualified review of health claims, contributor consent and storage quota checks. No paid services or payment integration in this batch.

## Consolidated installation
Use v30-media-combined-install.sql instead of the four individual migrations only if none are installed. Then install v30-media-engagement.sql. Verify MFA denial for ordinary members and aggregate counts for administrators. Custom photographic artwork remains deferred until private storage policies and quotas are verified. Do not use arbitrary external image URLs.
