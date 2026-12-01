import {
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';
import { user } from './auth';

const id = () => integer('id').primaryKey().generatedAlwaysAsIdentity();
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
const userRef = () =>
  text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' });
const bookRef = () =>
  integer('book_id')
    .notNull()
    .references(() => books.id, { onDelete: 'cascade' });

export const bookStatus = pgEnum('book_status', ['draft', 'published', 'hidden']);
export const shelf = pgEnum('shelf', ['reading', 'finished', 'want', 'favorite']);

export const sections = pgTable('sections', {
  id: id(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  /** What belongs in this section, so sections never overlap (spec §5). */
  rule: text('rule').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  coverColor: text('cover_color').notNull().default('#96552E'),
});

export const authors = pgTable('authors', {
  id: id(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  deathYearHijri: integer('death_year_hijri'),
  deathYearGregorian: integer('death_year_gregorian'),
  bio: text('bio').notNull().default(''),
});

export const books = pgTable(
  'books',
  {
    id: id(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    authorId: integer('author_id')
      .notNull()
      .references(() => authors.id),
    sectionId: integer('section_id')
      .notNull()
      .references(() => sections.id),
    description: text('description').notNull().default(''),
    /** Fixed pages of ~250 words (spec §6), not screen pages. */
    pageCount: integer('page_count').notNull().default(0),
    coverKey: text('cover_key'),
    pdfKey: text('pdf_key'),
    sourceName: text('source_name'),
    sourceUrl: text('source_url'),
    license: text('license'),
    attributionText: text('attribution_text'),
    status: bookStatus('status').notNull().default('draft'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('books_section_idx').on(t.sectionId), index('books_author_idx').on(t.authorId)],
);

export const chapters = pgTable(
  'chapters',
  {
    id: id(),
    bookId: bookRef(),
    position: integer('position').notNull(),
    title: text('title').notNull(),
    firstPage: integer('first_page').notNull(),
    lastPage: integer('last_page').notNull(),
    /** External text location (e.g. R2). Null: the text is in `chapter_texts` (phase 3 decision). */
    textKey: text('text_key'),
  },
  (t) => [unique('chapters_book_position_uq').on(t.bookId, t.position)],
);

/** A chapter's text, already split into fixed ~250-word pages. */
export const chapterTexts = pgTable('chapter_texts', {
  chapterId: integer('chapter_id')
    .primaryKey()
    .references(() => chapters.id, { onDelete: 'cascade' }),
  pages: jsonb('pages').$type<string[]>().notNull(),
});

export const bookSearch = pgTable(
  'book_search',
  {
    bookId: integer('book_id')
      .primaryKey()
      .references(() => books.id, { onDelete: 'cascade' }),
    /** Title + author + description after Arabic normalisation (spec §10). */
    normalizedText: text('normalized_text').notNull(),
  },
  (t) => [index('book_search_trgm_idx').using('gin', t.normalizedText.op('gin_trgm_ops'))],
);

export const readingProgress = pgTable(
  'reading_progress',
  {
    userId: userRef(),
    bookId: bookRef(),
    chapterPosition: integer('chapter_position').notNull().default(1),
    page: integer('page').notNull().default(1),
    percent: real('percent').notNull().default(0),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.bookId] })],
);

export const shelfItems = pgTable(
  'shelf_items',
  {
    userId: userRef(),
    bookId: bookRef(),
    shelf: shelf('shelf').notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.bookId, t.shelf] })],
);

export const dailyActivity = pgTable(
  'daily_activity',
  {
    userId: userRef(),
    /** Calendar day in Asia/Riyadh. */
    day: date('day', { mode: 'string' }).notNull(),
    pagesRead: integer('pages_read').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

export const userGoals = pgTable('user_goals', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  dailyPages: integer('daily_pages').notNull().default(10),
  yearlyBooks: integer('yearly_books'),
  year: integer('year'),
});

export const paths = pgTable('paths', {
  id: id(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  status: bookStatus('status').notNull().default('draft'),
});

export const pathItems = pgTable(
  'path_items',
  {
    pathId: integer('path_id')
      .notNull()
      .references(() => paths.id, { onDelete: 'cascade' }),
    bookId: bookRef(),
    position: integer('position').notNull(),
  },
  (t) => [primaryKey({ columns: [t.pathId, t.position] }), unique('path_items_path_book_uq').on(t.pathId, t.bookId)],
);

export const stories = pgTable('stories', {
  id: id(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  bookId: integer('book_id').references(() => books.id, { onDelete: 'set null' }),
  /** Scheduled day (Asia/Riyadh); null = in the pool for automatic picking (spec §5). */
  showOn: date('show_on', { mode: 'string' }).unique(),
  shownAt: timestamp('shown_at', { withTimezone: true }),
  createdAt: createdAt(),
});
