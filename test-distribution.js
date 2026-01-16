const { generateSampleHolders } = require('./distribute-tokens.js');

console.log('🧛‍♂️ DRACULA Token Distribution Test');
console.log('====================================\n');

// Generate 10 sample holders for testing
const holders = generateSampleHolders(10);

console.log('Generated 10 sample holders:');
holders.forEach((holder, index) => {
  console.log(`${index + 1}. ${holder.username} (${holder.tier}): ${holder.address}`);
});

console.log('\n📊 Distribution Summary:');
const tierCounts = {};
const totalTokens = holders.reduce((sum, holder) => {
  tierCounts[holder.tier] = (tierCounts[holder.tier] || 0) + 1;
  return sum + (holder.tier === 'early_adopter' ? 10000000 : 
                holder.tier === 'community_member' ? 5000000 : 1000000);
}, 0);

console.log(`Total Holders: ${holders.length}`);
console.log(`Total Tokens: ${totalTokens.toLocaleString()} DRACULA`);
console.log('Tier Distribution:');
Object.keys(tierCounts).forEach(tier => {
  console.log(`  ${tier}: ${tierCounts[tier]} holders`);
});

console.log('\n✅ Test completed! Use distribution-dashboard.html for full UI.');
