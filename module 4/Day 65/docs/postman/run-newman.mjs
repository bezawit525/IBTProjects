import newman from 'newman';
import path from 'node:path';

const dir = import.meta.dirname;

newman.run(
  {
    collection: path.join(
      dir,
      'Addis_Eats_Module4_Day60_65.postman_collection.json',
    ),
    environment: path.join(dir, 'Addis_Eats_Local.postman_environment.json'),
    reporters: ['cli', 'htmlextra', 'json'],
    reporter: {
      htmlextra: {
        export: path.join(dir, 'newman-report.html'),
        title: 'Addis Eats API — Module 4 (Days 60–65) Postman Test Report',
        showEnvironmentData: false,
      },
      json: {
        export: path.join(dir, 'newman-results.json'),
      },
    },
  },
  (err, summary) => {
    if (err) {
      console.error(err);
      process.exit(1);
    }
    const { requests, assertions } = summary.run.stats;
    console.log('SUMMARY_REQUESTS:', JSON.stringify(requests));
    console.log('SUMMARY_ASSERTIONS:', JSON.stringify(assertions));
    console.log('SUMMARY_FAILURES:', summary.run.failures.length);
    process.exit(summary.run.failures.length > 0 ? 1 : 0);
  },
);
