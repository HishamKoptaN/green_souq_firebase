const { assertFails, assertSucceeds, initializeTestEnvironment } = require('@firebase/rules-unit-testing');
const fs = require('fs');

(async () => {
  const testEnv = await initializeTestEnvironment({
    projectId: 'demo-green-souq-feedback',
    firestore: { rules: fs.readFileSync('../firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
  const user = testEnv.authenticatedContext('user-1');
  const other = testEnv.authenticatedContext('user-2');
  const valid = { title: 'x', description: 'y', createdAt: 1, userId: 'user-1' };

  await assertSucceeds(user.firestore().doc('complaints/c1').set(valid));
  await assertSucceeds(user.firestore().doc('suggestions/s1').set(valid));
  await assertFails(other.firestore().doc('complaints/c2').set(valid));
  await assertFails(user.firestore().doc('complaints/c3').set({ ...valid, extra: true }));
  await assertFails(user.firestore().doc('complaints/c4').set({ ...valid, createdAt: '1' }));
  console.log('feedback rules tests passed');
})().catch((err) => { console.error(err); process.exit(1); });
