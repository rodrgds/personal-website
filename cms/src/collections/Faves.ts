import { contentCollection } from "../content";
import { hidden, onlyFor, row, slug, tags, upload } from "../fields";

export const Faves = contentCollection(
  {
    slug: "faves",
    orderable: true,
    admin: {
      group: "Lists",
      useAsTitle: "title",
      defaultColumns: [
        "image",
        "title",
        "kind",
        "creator",
        "year",
        "rating",
        "hidden",
      ],
      listSearchableFields: ["title", "creator", "slug"],
      groupBy: true,
      pagination: { defaultLimit: 50 },
      description:
        "Favourite films, shows, podcasts, books, blogs, articles, videos.",
    },
    fields: [
      {
        name: "kind",
        type: "select",
        required: true,
        index: true,
        options: [
          "movies",
          "shows",
          "podcasts",
          "books",
          "blogs",
          "articles",
          "videos",
          "cool",
        ],
      },
      slug("title"),
      row(
        { name: "title", type: "text", required: true },
        {
          name: "creator",
          type: "text",
          admin: { description: "Director, author or channel." },
        },
      ),
      row(
        { name: "year", type: "text" },
        {
          name: "rating",
          type: "number",
          required: true,
          defaultValue: 5,
          min: 1,
          max: 5,
        },
      ),
      row(
        { name: "url", type: "text" },
        {
          name: "icon",
          type: "text",
          admin: { description: "An emoji when there is no picture." },
        },
      ),
      upload("image", "Poster or cover. Upload it; no outside links."),
      {
        name: "tmdbId",
        type: "number",
        admin: { condition: onlyFor("movies", "shows") },
      },
      { name: "comment", type: "textarea" },
      {
        name: "favoriteEpisodes",
        type: "array",
        admin: { condition: onlyFor("podcasts", "shows") },
        fields: [
          row(
            { name: "number", type: "text" },
            { name: "title", type: "text" },
          ),
        ],
      },
      hidden(),
      tags("categories"),
    ],
  },
  { drafts: false },
);
