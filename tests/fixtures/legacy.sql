INSERT INTO "User" ("id","name","email","plan") VALUES ('u1','Ada Lovelace','ada@example.test','PRO'), ('u2',NULL,'bob@example.test','FREE');
INSERT INTO "Caption" ("id","niche","tone","platform","hook","caption","hashtags","userId") VALUES ('c1','cooking','Funny','Instagram','Stop peeling garlic','Do this instead','#food #garlic','u1');
INSERT INTO "Idea" ("id","niche","platform","ideas","userId") VALUES ('i1','cooking','TikTok','[{"title":"One pan week"}]','u1'), ('i2','cooking','TikTok','not json at all','u2');
INSERT INTO "BioPage" ("id","username","userId") VALUES ('b1','ada','u1');
INSERT INTO "Link" ("id","title","url","bioPageId") VALUES ('l1','Shop','https://example.test','b1');
INSERT INTO "ScheduledPost" ("id","content","platform","scheduledAt","status","userId") VALUES
 ('p1','Done','X','2026-01-01','posted','u1'), ('p2','Later','X','2099-01-01','scheduled','u1'), ('p3','Missed','X','2026-01-01','scheduled','u2');
