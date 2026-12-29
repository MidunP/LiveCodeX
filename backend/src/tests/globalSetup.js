import { MongoMemoryServer } from "mongodb-memory-server";

/** @type {MongoMemoryServer | null} */
let mongod = null;

export async function setup() {
  mongod = await MongoMemoryServer.create();
  process.env.TEST_MONGO_URI = mongod.getUri();
}

export async function teardown() {
  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}
