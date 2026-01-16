require('dotenv').config();
const StellarSDK = require('@stellar/stellar-sdk');

// Configuration
const server = new StellarSDK.Horizon.Server('https://api.testnet.minepi.com');
const NETWORK_PASSPHRASE = 'Pi Testnet';

// Token Configuration
const DRACULA_ASSET = new StellarSDK.Asset(
  'DRACULA',
  'GC3E4SQ5EJKLLQ5Q3SNLAFND45OSACSWGR4BTM67WTODT674SZVKFLFT'
);

// Distribution amounts per tier
const TIERS = {
  early_adopter: {
    amount: '10000000',      // 10M DRACULA
    description: 'Early Adopter - First 100 holders'
  },
  community_member: {
    amount: '5000000',       // 5M DRACULA
    description: 'Community Member - Next 300 holders'
  },
  supporter: {
    amount: '1000000',       // 1M DRACULA
    description: 'Supporter - Next 600 holders'
  }
};

// Holder list (replace with actual holder addresses)
const HOLDERS = [
  // Early Adopters (100 holders)
  { address: 'GABC1234567890ABCDEF1234567890ABCDEF', tier: 'early_adopter', username: 'user1' },
  { address: 'GDEF1234567890ABCDEF1234567890ABCDEF', tier: 'early_adopter', username: 'user2' },
  // Add more holders...
  
  // Community Members (300 holders)
  { address: 'GHIJ1234567890ABCDEF1234567890ABCDEF', tier: 'community_member', username: 'user101' },
  // Add more holders...
  
  // Supporters (600 holders)
  { address: 'KLMN1234567890ABCDEF1234567890ABCDEF', tier: 'supporter', username: 'user401' },
  // Add more holders...
];

class TokenDistributor {
  constructor() {
    this.distributorKeypair = StellarSDK.Keypair.fromSecret(process.env.DISTRIBUTOR_SECRET_KEY);
    this.issuerKeypair = StellarSDK.Keypair.fromSecret(process.env.ISSUER_SECRET_KEY);
    this.distributionResults = [];
  }

  async loadAccount() {
    try {
      const account = await server.loadAccount(this.distributorKeypair.publicKey());
      console.log(`✅ Distributor account loaded: ${this.distributorKeypair.publicKey()}`);
      console.log(`💰 Current balance: ${this.getBalance(account, 'DRACULA')} DRACULA`);
      return account;
    } catch (error) {
      console.error('❌ Error loading distributor account:', error.message);
      throw error;
    }
  }

  getBalance(account, assetCode) {
    if (assetCode === 'native') {
      return account.balances.find(b => b.asset_type === 'native')?.balance || '0';
    }
    return account.balances.find(b => b.asset_code === assetCode)?.balance || '0';
  }

  async createDistributionTransaction(holder) {
    try {
      console.log(`\n🎯 Creating distribution for ${holder.username} (${holder.tier})`);
      
      const account = await server.loadAccount(this.distributorKeypair.publicKey());
      const response = await server.ledgers().order('desc').limit(1).call();
      const baseFee = response.records[0].base_fee_in_stroops;
      
      const amount = TIERS[holder.tier].amount;
      
      const transaction = new StellarSDK.TransactionBuilder(account, {
        fee: baseFee,
        networkPassphrase: NETWORK_PASSPHRASE,
        timebounds: await server.fetchTimebounds(90),
      })
      .addOperation(
        StellarSDK.Operation.payment({
          destination: holder.address,
          asset: DRACULA_ASSET,
          amount: amount,
          source: this.distributorKeypair.publicKey()
        })
      )
      .addMemo(StellarSDK.Memo.text(`DRACULA Airdrop - ${holder.tier}`))
      .build();

      transaction.sign(this.distributorKeypair);
      
      return {
        transaction,
        holder,
        amount,
        status: 'pending'
      };
      
    } catch (error) {
      console.error(`❌ Error creating transaction for ${holder.username}:`, error.message);
      return {
        holder,
        amount: TIERS[holder.tier].amount,
        error: error.message,
        status: 'failed'
      };
    }
  }

  async distributeToHolders(holders, batchSize = 10) {
    console.log(`🚀 Starting distribution to ${holders.length} holders...\n`);
    
    const batches = [];
    for (let i = 0; i < holders.length; i += batchSize) {
      batches.push(holders.slice(i, i + batchSize));
    }
    
    console.log(`📦 Processing ${batches.length} batches of ${batchSize} holders each\n`);
    
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];
      console.log(`\n📦 Processing batch ${batchIndex + 1}/${batches.length}`);
      
      // Create transactions for batch
      const transactions = [];
      for (const holder of batch) {
        const result = await this.createDistributionTransaction(holder);
        transactions.push(result);
      }
      
      // Submit transactions
      for (const tx of transactions) {
        if (tx.error) {
          this.distributionResults.push(tx);
          continue;
        }
        
        try {
          console.log(`📤 Sending ${tx.amount} DRACULA to ${tx.holder.username}...`);
          const result = await server.submitTransaction(tx.transaction);
          
          const successResult = {
            holder: tx.holder,
            amount: tx.amount,
            transactionHash: result.hash,
            status: 'success',
            timestamp: new Date().toISOString()
          };
          
          this.distributionResults.push(successResult);
          console.log(`✅ Success! Hash: ${result.hash}`);
          
          // Wait between transactions to avoid rate limiting
          await this.sleep(2000);
          
        } catch (error) {
          console.error(`❌ Failed to send to ${tx.holder.username}:`, error.message);
          
          const failedResult = {
            holder: tx.holder,
            amount: tx.amount,
            error: error.message,
            status: 'failed',
            timestamp: new Date().toISOString()
          };
          
          this.distributionResults.push(failedResult);
        }
      }
      
      // Wait between batches
      if (batchIndex < batches.length - 1) {
        console.log(`⏳ Waiting 10 seconds before next batch...`);
        await this.sleep(10000);
      }
    }
    
    console.log(`\n🎉 Distribution completed!`);
    this.printSummary();
  }

  printSummary() {
    const successful = this.distributionResults.filter(r => r.status === 'success');
    const failed = this.distributionResults.filter(r => r.status === 'failed');
    const totalDistributed = successful.reduce((sum, r) => sum + parseFloat(r.amount), 0);
    
    console.log('\n📊 DISTRIBUTION SUMMARY');
    console.log('========================');
    console.log(`✅ Successful: ${successful.length}`);
    console.log(`❌ Failed: ${failed.length}`);
    console.log(`💰 Total Distributed: ${totalDistributed.toLocaleString()} DRACULA`);
    
    if (failed.length > 0) {
      console.log('\n❌ FAILED DISTRIBUTIONS:');
      failed.forEach(result => {
        console.log(`  - ${result.holder.username}: ${result.error}`);
      });
    }
    
    console.log('\n🎯 SUCCESSFUL DISTRIBUTIONS:');
    successful.forEach(result => {
      console.log(`  ✅ ${result.holder.username}: ${result.amount} DRACULA (Hash: ${result.transactionHash})`);
    });
  }

  async generateHolderReport() {
    console.log('\n📋 GENERATING HOLDER REPORT...');
    
    const report = {
      timestamp: new Date().toISOString(),
      total_holders: HOLDERS.length,
      tiers: {},
      total_tokens: 0
    };
    
    // Calculate totals per tier
    Object.keys(TIERS).forEach(tier => {
      const tierHolders = HOLDERS.filter(h => h.tier === tier);
      report.tiers[tier] = {
        count: tierHolders.length,
        amount_per_holder: TIERS[tier].amount,
        total_amount: (parseFloat(TIERS[tier].amount) * tierHolders.length).toString()
      };
      report.total_tokens += parseFloat(report.tiers[tier].total_amount);
    });
    
    console.log('\n📊 HOLDER DISTRIBUTION REPORT');
    console.log('=============================');
    console.log(`Total Holders: ${report.total_holders}`);
    console.log(`Total Tokens to Distribute: ${report.total_tokens.toLocaleString()} DRACULA`);
    
    Object.keys(report.tiers).forEach(tier => {
      const tierInfo = report.tiers[tier];
      console.log(`\n${tier.toUpperCase()}:`);
      console.log(`  Holders: ${tierInfo.count}`);
      console.log(`  Amount per holder: ${tierInfo.amount_per_holder} DRACULA`);
      console.log(`  Total for tier: ${parseFloat(tierInfo.total_amount).toLocaleString()} DRACULA`);
    });
    
    return report;
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async validateHolders() {
    console.log('\n🔍 VALIDATING HOLDER ADDRESSES...');
    
    const validHolders = [];
    const invalidHolders = [];
    
    for (const holder of HOLDERS) {
      try {
        // Check if address is valid Stellar address
        StellarSDK.StrKey.decodeEd25519PublicKey(holder.address);
        validHolders.push(holder);
      } catch (error) {
        console.log(`❌ Invalid address for ${holder.username}: ${holder.address}`);
        invalidHolders.push({ ...holder, error: error.message });
      }
    }
    
    console.log(`✅ Valid addresses: ${validHolders.length}`);
    console.log(`❌ Invalid addresses: ${invalidHolders.length}`);
    
    return { validHolders, invalidHolders };
  }
}

// Sample holders generator for testing
function generateSampleHolders(count = 1000) {
  console.log(`🎲 Generating ${count} sample holders...`);
  
  const holders = [];
  const tierDistribution = {
    early_adopter: Math.floor(count * 0.1),    // 10%
    community_member: Math.floor(count * 0.3),  // 30%
    supporter: Math.floor(count * 0.6)           // 60%
  };
  
  let holderIndex = 1;
  
  // Early adopters
  for (let i = 0; i < tierDistribution.early_adopter; i++) {
    holders.push({
      address: StellarSDK.Keypair.random().publicKey(),
      tier: 'early_adopter',
      username: `early_adopter_${holderIndex++}`
    });
  }
  
  // Community members
  for (let i = 0; i < tierDistribution.community_member; i++) {
    holders.push({
      address: StellarSDK.Keypair.random().publicKey(),
      tier: 'community_member',
      username: `community_${holderIndex++}`
    });
  }
  
  // Supporters
  for (let i = 0; i < tierDistribution.supporter; i++) {
    holders.push({
      address: StellarSDK.Keypair.random().publicKey(),
      tier: 'supporter',
      username: `supporter_${holderIndex++}`
    });
  }
  
  console.log(`✅ Generated ${holders.length} sample holders`);
  return holders;
}

// Main execution
async function main() {
  console.log('🧛‍♂️ DRACULA TOKEN - Distribution Manager');
  console.log('==========================================\n');
  
  const distributor = new TokenDistributor();
  
  try {
    // Load distributor account
    await distributor.loadAccount();
    
    // Generate sample holders (remove this in production)
    const sampleHolders = generateSampleHolders(1000);
    
    // Validate holders
    const { validHolders, invalidHolders } = await distributor.validateHolders();
    
    if (invalidHolders.length > 0) {
      console.log(`\n⚠️ Found ${invalidHolders.length} invalid addresses. Please fix before proceeding.`);
      return;
    }
    
    // Generate report
    const report = await distributor.generateHolderReport();
    
    // Ask for confirmation
    console.log(`\n🤔 Ready to distribute ${report.total_tokens.toLocaleString()} DRACULA to ${validHolders.length} holders.`);
    console.log('⚠️ This will use real tokens from the distributor account!');
    
    // In production, you might want to add a confirmation step here
    // const readline = require('readline');
    // const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    // const answer = await new Promise(resolve => rl.question('Proceed? (y/n): ', resolve));
    // rl.close();
    
    // if (answer.toLowerCase() !== 'y') {
    //   console.log('❌ Distribution cancelled.');
    //   return;
    // }
    
    // Start distribution
    await distributor.distributeToHolders(validHolders);
    
    // Save results to file
    const fs = require('fs');
    fs.writeFileSync(
      `distribution-results-${Date.now()}.json`,
      JSON.stringify({
        report,
        results: distributor.distributionResults
      }, null, 2)
    );
    
    console.log('\n💾 Results saved to distribution-results.json');
    
  } catch (error) {
    console.error('❌ Distribution failed:', error.message);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}

module.exports = {
  TokenDistributor,
  generateSampleHolders,
  TIERS
};
