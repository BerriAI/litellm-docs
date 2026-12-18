const {readFileSync} = require('node:fs');
const {rankKeywords, validSearchBody} = require('./keyword-api');
const {loadRuntimeIndex} = require('./runtime-index');

const pathname = url => url.split(/[?#]/, 1)[0].replace(/\/$/, '') || '/';

function auditQueries(index, cases) {
  if (!Array.isArray(cases) || !cases.length) throw new Error('Expected a nonempty JSON list of queries.');
  return cases.map((entry, i) => {
    const {query, expected_path: expectedPath, max_rank: maxRank = 3} = entry || {};
    if (!validSearchBody({query}) || typeof expectedPath !== 'string' || !/^\/(?!\/)[^\s?#]*$/.test(expectedPath)) {
      throw new Error(`Entry ${i + 1} must have a valid query and an expected_path such as /docs/proxy/budgets.`);
    }
    if (![3, 5].includes(maxRank)) throw new Error(`Entry ${i + 1} max_rank must be 3 or 5.`);
    const {results} = rankKeywords(index, query);
    const position = results.findIndex(result => pathname(result.url) === pathname(expectedPath));
    return {query, expected_path: expectedPath, rank: position < 0 ? null : position + 1, max_rank: maxRank,
      top_results: results.slice(0, maxRank).map(result => result.url)};
  });
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    const check = args[0] === '--check';
    const [queryFile, indexFile = 'build/search-runtime.bin', ...extra] = check ? args.slice(1) : args;
    if (!queryFile || extra.length) throw new Error('Usage: node search/golden-queries.js [--check] queries.json [search-runtime.bin]');
    const cases = JSON.parse(readFileSync(queryFile, 'utf8'));
    const index = loadRuntimeIndex(readFileSync(indexFile));
    const results = auditQueries(index, cases);
    if (check) {
      const failures = results.filter(({rank, max_rank}) => rank === null || rank > max_rank);
      for (const {query, expected_path, rank, max_rank, top_results} of failures) {
        console.error(`${JSON.stringify(query)} → ${expected_path}: ${rank ?? 'not in top 100'} (need top ${max_rank}); found ${top_results.join(', ') || 'no results'}`);
      }
      console.log(`${results.length - failures.length}/${results.length} golden queries met their ranking target.`);
      if (failures.length) process.exitCode = 1;
    } else {
      console.log(JSON.stringify(results, null, 2));
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = {auditQueries};
