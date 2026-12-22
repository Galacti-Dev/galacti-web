import type { NewsArticle } from './api/spaceflightNews';

const STOP_WORDS = new Set(
  (
    'system systems issue test tests testing technology technologies concept global european january february march april june july august september october november december ' +
    'about after again agency ahead also amid among another back based been before being between both ' +
    'coming could days during each early every final first five flight following four from have here ' +
    'high into just know last late latest launch launched launches launching learn live coverage look ' +
    'looks made make makes many mission missions month months more most much nasa near nearly news next ' +
    'only other over part plan plans program project quarter ready report research rocket rockets said scheduled science ' +
    'second set several share shares show shows since some space spacecraft such take takes team than that ' +
    'their them then there these they third this those three through time today toward towards under until ' +
    'update upcoming used using very week weeks were what when where which while will with within work ' +
    'world would year years your'
  ).split(' '),
);

/** Names and subjects: words of at least 4 letters that are not on the list of common ones */
function keywords(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[’']s\b/g, '')
    .match(/[\p{L}][\p{L}\d]{3,}/gu);
  return new Set((words ?? []).filter((word) => !STOP_WORDS.has(word)));
}

const SAME_LAUNCH_SCORE = 10;
/** One name shared by both titles, or a few words shared by the summaries */
const MIN_SCORE = 3;

/**
 * Articles from the downloaded list that share a launch or names with the given one. Words from
 * titles count three times as much.
 */
export function findRelatedArticles(
  article: NewsArticle,
  list: NewsArticle[],
  limit = 3,
): NewsArticle[] {
  const others = list.filter((other) => other.id !== article.id && other.url !== article.url);
  const describe = (item: NewsArticle) => ({
    title: keywords(item.title),
    all: keywords(`${item.title} ${item.summary}`),
  });
  const own = describe(article);

  return others
    .map((other) => {
      const { title, all } = describe(other);
      let score = 0;
      for (const word of own.all) {
        if (!all.has(word)) continue;
        score += own.title.has(word) && title.has(word) ? 3 : 1;
      }
      if (article.launchIds?.some((id) => other.launchIds?.includes(id))) score += SAME_LAUNCH_SCORE;
      return { other, score };
    })
    .filter(({ score }) => score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score || b.other.publishedAt.localeCompare(a.other.publishedAt))
    .slice(0, limit)
    .map(({ other }) => other);
}
