const LEVELS = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
const USER_AGENT = 'pixel-howl';

const QUERY = `query($login: String!, $after: String) {
  user(login: $login) {
    createdAt
    pullRequests { totalCount }
    issues { totalCount }
    contributionsCollection { contributionCalendar { weeks { contributionDays { contributionLevel weekday } } } }
    repositories(first: 100, after: $after, isFork: false, ownerAffiliations: OWNER) {
      pageInfo { hasNextPage endCursor }
      nodes { stargazerCount languages(first: 20, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } } }
    }
  }
}`;

async function request(fetch, url, token, body) {
  const response = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': USER_AGENT },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`GitHub API answered ${response.status} for ${url}`);
  const json = await response.json();
  if (json.errors) throw new Error(`GitHub API: ${json.errors.map((e) => e.message).join('; ')}`);
  return json;
}

// Only totals leave this function: no repository names, so private work stays private.
export async function fetchStats({ user, token, fetch = globalThis.fetch }) {
  const repositories = [];
  let account;
  let after = null;
  do {
    const { data } = await request(fetch, 'https://api.github.com/graphql', token, { query: QUERY, variables: { login: user, after } });
    account = data.user;
    repositories.push(...account.repositories.nodes);
    after = account.repositories.pageInfo.hasNextPage ? account.repositories.pageInfo.endCursor : null;
  } while (after);
  const commits = await request(fetch, `https://api.github.com/search/commits?q=author:${encodeURIComponent(user)}&per_page=1`, token);

  const languages = new Map();
  for (const { languages: { edges } } of repositories) {
    for (const { size, node } of edges) languages.set(node.name, (languages.get(node.name) ?? 0) + size);
  }
  return {
    createdAt: account.createdAt,
    commits: commits.total_count,
    pullRequests: account.pullRequests.totalCount,
    issues: account.issues.totalCount,
    stars: repositories.reduce((sum, r) => sum + r.stargazerCount, 0),
    languages: [...languages].map(([name, size]) => ({ name, size })),
    calendar: account.contributionsCollection.contributionCalendar.weeks.map((week) =>
      week.contributionDays.map((d) => ({ level: LEVELS.indexOf(d.contributionLevel), weekday: d.weekday }))),
  };
}

// The REST and GraphQL APIs do not expose the profile time zone; the public profile page does,
// when "Display current local time" is on.
export async function fetchUtcOffset({ user, fetch = globalThis.fetch }) {
  try {
    const response = await fetch(`https://github.com/${encodeURIComponent(user)}`, { headers: { 'user-agent': USER_AGENT } });
    const match = response.ok && (await response.text()).match(/data-hours-ahead-of-utc="(-?[\d.]+)"/);
    return match ? Number(match[1]) : null;
  } catch {
    return null;
  }
}
