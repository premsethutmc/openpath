/**
 * Mathematics completion: the acceptance journeys (mathematics-journeys.mjs) against the real Django API.
 * Run (Django, test clock): YEAR_API=django OPENPATH_TEST_CLOCK_FILE=… node --import tsx --test e2e/mathematics-completion.test.mjs
 *
 * The helpers live in mathematics-helpers.mjs. They used to live here and import the journeys with a top-level await while
 * the journeys imported them back: that cycle never settled, so this file hung until it was killed and ran no journey.
 */
import "./mathematics-journeys.mjs";
