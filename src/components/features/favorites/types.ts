/** One row of the faves query, ready for the page. */
export interface Fave {
  id: number;
  kind: string;
  section: string;
  title: string;
  author: string | null;
  year: string | null;
  rating: number;
  categories: string[];
  url: string | null;
  image: string | null;
  icon: string | null;
  comment: string | null;
}
