import assert from "node:assert/strict";
import { test } from "node:test";
import { ensureQuizAttemptIndexes } from "./quizAttemptIndexes.js";

test("quiz attempt startup normalizes duplicate active records and awaits the equality index", async () => {
  const operations = [];
  const indexes = [
    { name:"_id_", key:{ _id:1 }, unique:true },
    {
      name:"student_1_quiz_1",
      key:{ student:1, quiz:1 },
      unique:true,
      partialFilterExpression:{ status:{ $in:["active","submitting"] } },
    },
  ];
  const collection = {
    aggregate(pipeline) {
      operations.push(["aggregate",pipeline]);
      return {
        async toArray() {
          return [{
            attempts:["oldest","duplicate"],
            count:2,
          }];
        },
      };
    },
    async updateMany(filter, update) {
      operations.push(["updateMany",filter,update]);
    },
    async indexes() {
      operations.push(["indexes"]);
      return [...indexes];
    },
    async dropIndex(name) {
      operations.push(["dropIndex",name]);
      const index=indexes.findIndex((entry)=>entry.name===name);
      if(index>=0)indexes.splice(index,1);
    },
  };
  const model={
    collection,
    async createCollection() {
      const error=new Error("collection exists");
      error.code=48;
      throw error;
    },
    async createIndexes() {
      operations.push(["createIndexes"]);
      await new Promise((resolve) => setTimeout(resolve, 5));
      indexes.push({
        name:"one_active_quiz_attempt_per_student",
        key:{student:1,quiz:1},
        unique:true,
        partialFilterExpression:{status:"active"},
      });
    },
  };

  await ensureQuizAttemptIndexes(model);

  const duplicateCleanup=operations.find((entry)=>entry[0]==="updateMany"&&entry[1]._id?.$in);
  assert.deepEqual(duplicateCleanup[1]._id.$in,["duplicate"]);
  assert.equal(duplicateCleanup[2].$set.status,"expired");
  assert.ok(operations.some((entry)=>entry[0]==="dropIndex"&&entry[1]==="student_1_quiz_1"));
  assert.ok(operations.some((entry)=>entry[0]==="createIndexes"));
  assert.ok(indexes.some((entry)=>entry.name==="one_active_quiz_attempt_per_student"));
});
