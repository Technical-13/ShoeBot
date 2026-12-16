'use strict';

/** Ensures repository labels exist and returns their names.
 *
 * @param { Object } github
 * @param { Object } context
 * @param { Array } definitions
 * @returns { Promise< Array >}
 */
async function getLabels( github, context, definitions = [] ) {
  const { owner, repo } = context.repo;
  const labels = await github.paginate( github.rest.issues.listLabelsForRepo, { owner, repo, per_page: 100 } );
  const existing = new Set( labels.map( label => label.name ) );
  for ( const label of definitions ) {
    if ( existing.has( label.name ) ) continue;
    try { await github.rest.issues.createLabel( { owner, repo, ...label } ); }
    catch ( error ) { if ( error.status !== 422 ) throw error; }
  }
  return definitions.map( label => label.name );
}

module.exports = { getLabels };