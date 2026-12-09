# Publishing blog posts from the dashboard

Staff write posts at `/dashboard` → **Blog** (newspaper icon in the left bar).

## How a post gets onto the website

1. **Save draft**: stored in Firestore (`posts` collection) with `status: "draft"`. Not on the website.
2. **Publish**: sets `status: "published"`. Pick a future **Publish date** to schedule it instead.
3. Every hour (minute 17), the GitHub workflow `.github/workflows/astro.yml` runs
   `scripts/posts-changed.mjs`. It compares the published posts in Firestore with
   `https://cherokeeautosalestn.com/posts-version.txt`. If anything changed (new post, edit,
   unpublish, delete, or a scheduled date arrived), the site is rebuilt and deployed (about 3 minutes).
   If nothing changed, the job stops after a few seconds.
4. The build (`src/lib/posts.ts`) turns each live post into a normal static page at
   `/blog/<web-address>`. It also lists the post on `/blog`, the homepage, the sitemap and `llms.txt`.

To publish immediately: GitHub → **Actions** → *Deploy to GitHub Pages* → **Run workflow**.

### Rules the code enforces

- Posts are **Markdown only**. Any HTML typed into a post is shown as text, never run.
- The articles in `src/content/blog/` are listed in the dashboard too (marked **On website**).
  Editing one saves a copy in Firestore (`file-<slug>`, `overridesFile: true`). Once you publish
  that copy, it replaces the file version on the site at the same address. **Discard edits** deletes
  the copy and the original comes back. The file itself is never changed.
- A *new* dashboard post can never take over an existing article's address. If its web address
  matches a file in `src/content/blog/`, the build skips it and logs a warning. The editor also
  warns about this while you type.
- The web address is locked once a post has been published, so links keep working.
- If Firestore can't be reached during a GitHub build, the build fails on purpose. The live site
  then keeps its current posts instead of publishing without them.

### Things to know

- GitHub pauses scheduled workflows in a repository with no activity for 60 days. If posts
  stop appearing, open the Actions tab and re-enable the workflow, or push any commit.
- The hourly schedule only starts once this workflow is on the `main` branch.
- Cover and inline photos are uploaded to Firebase Storage under `blogImages/<post id>/`.
  Large photos are shrunk to 2000px JPEG first.

## Firebase security rules (required before using this live)

The website reads published posts without signing in. Only staff may write. In the
Firebase console, open **Firestore Database → Rules** and add a `posts` block next to your
existing rules. Use your real staff login email(s) in place of the example:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isStaff() {
      return request.auth != null
        && request.auth.token.email in ['staff@example.com'];
    }

    match /posts/{postId} {
      // The website (signed out) may read published posts only; staff can read drafts.
      allow read: if resource.data.status == 'published' || isStaff();
      allow write: if isStaff();
    }

    // ...keep your existing rules for /vehicles here...
  }
}
```

Storage → **Rules**, add:

```
match /b/{bucket}/o {
  match /blogImages/{postId}/{file} {
    allow read: if true;
    allow write: if request.auth != null
      && request.auth.token.email in ['staff@example.com']
      && request.resource.size < 10 * 1024 * 1024
      && request.resource.contentType.matches('image/.*');
  }
}
```

Why the email check: `request.auth != null` alone lets *anyone* who creates an account in
this Firebase project write. Email/password sign-up is open by default unless it is turned
off. The same check is worth adding to the `vehicles` rules.

## Trying it locally without real data

`npm run dashboard:preview` starts the dashboard at http://localhost:4330/dashboard with
fake Firebase, sample cars and sample posts (login details in `src/dashboard/preview/README.md`).
