const MODES = {
  office: require('./office'),
  family: require('./family'),
  adult: require('./adult'),
  puzzles: require('./puzzles'),
  holiday: require('./holiday'),
};

// Extra questions live in questions/more/<mode>.js, keyed by category name.
// They are appended to the matching category here, so each category has a bigger pool.
for (const [id, mode] of Object.entries(MODES)) {
  let more = {};
  try { more = require(`./more/${id}`); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
  for (const [name, extra] of Object.entries(more)) {
    const cat = mode.categories.find((c) => c.name === name);
    if (!cat) throw new Error(`questions/more/${id}.js: no category named "${name}"`);
    cat.questions = cat.questions.concat(extra);
  }
}

module.exports.MODES = MODES;
