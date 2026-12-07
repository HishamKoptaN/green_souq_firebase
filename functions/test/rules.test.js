const { assertFails, assertSucceeds, initializeTestEnvironment } = require('@firebase/rules-unit-testing');
const fs = require('fs');

(async () => {
  const rules = fs.readFileSync('../firestore.rules', 'utf8');
  const testEnv = await initializeTestEnvironment({
    projectId: 'demo-green-souq',
    firestore: { rules, host: '127.0.0.1', port: 8080 },
  });

  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('notifications/n1').set({
      userId: 'user-1', title: 'x', body: 'y', type: 'test', createdAt: 1,
    });
    await context.firestore().doc('products/p1').set({
      sellerId: 'user-1', name: 'x', createdAt: 1,
    });
  });

  const user = testEnv.authenticatedContext('user-1');
  const other = testEnv.authenticatedContext('user-2');
  const guest = testEnv.unauthenticatedContext();

  await assertSucceeds(user.firestore().doc('notifications/n1').get());
  await assertFails(other.firestore().doc('notifications/n1').get());
  await assertSucceeds(user.firestore().doc('products/p1').get());
  await assertFails(user.firestore().doc('products/p1').update({ name: 'hack' }));
  await assertFails(guest.firestore().doc('users/user-1').get());

  console.log('firestore rules tests passed');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
