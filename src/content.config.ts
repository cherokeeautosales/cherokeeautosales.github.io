import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blogCollection = defineCollection({
    loader: glob({
        base: './src/content/blog',
        pattern: '**/*.md',
        generateId: ({ entry }) => entry.replace(/\.md$/, ''),
    }),
    schema: ({ image }) => z.object({
        /** On-page headline (H1). */
        title: z.string(),
        /** Meta description and card summary. */
        description: z.string(),
        /** Optional SEO <title>; defaults to "<title> | Cherokee Auto Sales TN". */
        metaTitle: z.string().optional(),
        /** Fallback icon (react-icons/fa name) for posts without a cover image. */
        icon: z.string().default("FaCar"),
        cover: image().optional(),
        /** Alt text for the cover image (describe what the banner says). */
        coverAlt: z.string().optional(),
        /** Publish date, used for sorting and in the article's structured data. */
        pubDate: z.coerce.date().optional(),
    }),
});

export const collections = {
    'blog': blogCollection,
};
