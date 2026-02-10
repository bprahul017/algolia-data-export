import dotenv from "dotenv";
dotenv.config();

import algoliasearch from "algoliasearch";
import fs from "fs";
import archiver from "archiver";

if (!process.env.APP_ID || !process.env.API_KEY || !process.env.NODE_ENV) {
  console.error("Missing APP_ID or API_KEY OR NODE_ENV in .env file");
  process.exit(1);
}

const dumpName = `algolia_${process.env.NODE_ENV}_dump_${Date.now()}`;

const client = algoliasearch(process.env.APP_ID, process.env.API_KEY);

async function exportIndex(index, filename) {
  try {
    const records = [];
    const browser = await index.browseObjects({
      batch: (batch) => {
        records.push(...batch);
      },
    });
    await browser;
    fs.writeFileSync(filename, JSON.stringify(records, null, 2));
    console.log(
      `Export completed. Saved ${records.length} records to ${filename}`,
    );
  } catch (error) {
    console.error(`Failed to export ${filename}:`, error);
  }
}

function zipDirectory(sourceDir, outPath) {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(outPath);
    const archive = archiver("zip", { zlib: { level: 9 } });

    output.on("close", resolve);
    archive.on("error", reject);

    archive.pipe(output);
    archive.directory(sourceDir, false);
    archive.finalize();
  });
}

// Run exports sequentially to avoid rate limits
async function main() {
  // creating dump directory
  fs.mkdirSync(dumpName, { recursive: true });

  // exporting indexes
  await exportIndex(client.initIndex("college"), `./${dumpName}/college.json`);
  await exportIndex(client.initIndex("schools"), `./${dumpName}/schools.json`);
  await exportIndex(
    client.initIndex("playschools"),
    `./${dumpName}/playschools.json`,
  );
  await exportIndex(
    client.initIndex("institutes"),
    `./${dumpName}/institutes.json`,
  );

  // directory compressed into zip file
  await zipDirectory(dumpName, `${dumpName}.zip`);
  console.log("Success fully compressed the export")


  // remove directory
  fs.rmSync(`./${dumpName}`, {
    recursive: true,
    force: true,
  });
  console.log("Directory removed forcefully")
}

main().catch(console.error);
