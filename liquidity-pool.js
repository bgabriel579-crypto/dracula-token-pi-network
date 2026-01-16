require('dotenv').config();
const StellarSDK = require('@stellar/stellar-sdk');

// Configuration
const server = new StellarSDK.Horizon.Server('https://api.testnet.minepi.com');
const NETWORK_PASSPHRASE = 'Pi Testnet';

// DRACULA Token Configuration
const DRACULA_ASSET = new StellarSDK.Asset(
  'DRACULA',
  'GC3E4SQ5EJKLLQ5Q3SNLAFND45OSACSWGR4BTM67WTODT674SZVKFLFT'
);
const NATIVE_ASSET = StellarSDK.Asset.native();

// Load accounts
async function loadAccount(publicKey) {
  try {
    const account = await server.loadAccount(publicKey);
    console.log(`✅ Account loaded: ${publicKey}`);
    console.log(`💰 Balance: ${account.balances.find(b => b.asset_type === 'native')?.balance || 0} PI`);
    return account;
  } catch (error) {
    console.error(`❌ Error loading account ${publicKey}:`, error.message);
    throw error;
  }
}

// Create Liquidity Pool
async function createLiquidityPool() {
  try {
    console.log('🚀 Starting DRACULA Liquidity Pool creation...\n');

    // Load issuer account
    const issuerKeypair = StellarSDK.Keypair.fromSecret(process.env.ISSUER_SECRET_KEY);
    const issuerAccount = await loadAccount(issuerKeypair.publicKey());

    // Get base fee
    const response = await server.ledgers().order('desc').limit(1).call();
    const baseFee = response.records[0].base_fee_in_stroops;

    // Create liquidity pool transaction
    const poolTransaction = new StellarSDK.TransactionBuilder(issuerAccount, {
      fee: baseFee,
      networkPassphrase: NETWORK_PASSPHRASE,
      timebounds: await server.fetchTimebounds(90),
    })
    .addOperation(
      StellarSDK.Operation.liquidityPoolDeposit({
        liquidityPoolId: StellarSDK.LiquidityPool.getLiquidityPoolId(
          DRACULA_ASSET,
          NATIVE_ASSET,
          StellarSDK.LiquidityPoolFeeV18
        ),
        maxAmountA: '10000000', // 10M DRACULA
        maxAmountB: '1000',      // 1000 PI
        minPrice: '0.0001',       // 1 DRACULA = 0.0001 PI
        maxPrice: '0.001',        // 1 DRACULA = 0.001 PI
      })
    )
    .build();

    poolTransaction.sign(issuerKeypair);

    console.log('📝 Submitting liquidity pool transaction...');
    const result = await server.submitTransaction(poolTransaction);
    
    console.log('✅ Liquidity Pool created successfully!');
    console.log(`🔗 Transaction Hash: ${result.hash}`);
    
    // Get pool ID
    const poolId = StellarSDK.LiquidityPool.getLiquidityPoolId(
      DRACULA_ASSET,
      NATIVE_ASSET,
      StellarSDK.LiquidityPoolFeeV18
    );
    
    console.log(`🏊 Pool ID: ${poolId}`);
    console.log(`💧 Initial Liquidity: 10M DRACULA + 1000 PI`);
    
    return { success: true, poolId, transactionHash: result.hash };

  } catch (error) {
    console.error('❌ Error creating liquidity pool:', error.message);
    
    if (error.response && error.response.data && error.response.data.extras) {
      console.error('Transaction result:', error.response.data.extras.result_codes);
    }
    
    return { success: false, error: error.message };
  }
}

// Check existing pools
async function checkExistingPools() {
  try {
    console.log('🔍 Checking existing DRACULA pools...\n');
    
    const pools = await server.liquidityPools()
      .forAsset(DRACULA_ASSET)
      .call();
    
    if (pools.records.length > 0) {
      console.log(`✅ Found ${pools.records.length} DRACULA pool(s):`);
      pools.records.forEach((pool, index) => {
        console.log(`${index + 1}. Pool ID: ${pool.id}`);
        console.log(`   Total Shares: ${pool.total_shares}`);
        console.log(`   Reserves: ${JSON.stringify(pool.reserves)}`);
      });
      return pools.records;
    } else {
      console.log('ℹ️ No DRACULA pools found. Creating new pool...');
      return [];
    }
  } catch (error) {
    console.error('❌ Error checking pools:', error.message);
    return [];
  }
}

// Add more liquidity
async function addLiquidity(poolId, draculaAmount, piAmount) {
  try {
    console.log(`💧 Adding liquidity: ${draculaAmount} DRACULA + ${piAmount} PI\n`);
    
    const issuerKeypair = StellarSDK.Keypair.fromSecret(process.env.ISSUER_SECRET_KEY);
    const issuerAccount = await loadAccount(issuerKeypair.publicKey());
    
    const response = await server.ledgers().order('desc').limit(1).call();
    const baseFee = response.records[0].base_fee_in_stroops;

    const addLiquidityTx = new StellarSDK.TransactionBuilder(issuerAccount, {
      fee: baseFee,
      networkPassphrase: NETWORK_PASSPHRASE,
      timebounds: await server.fetchTimebounds(90),
    })
    .addOperation(
      StellarSDK.Operation.liquidityPoolDeposit({
        liquidityPoolId: poolId,
        maxAmountA: draculaAmount,
        maxAmountB: piAmount,
        minPrice: '0.0001',
        maxPrice: '0.001',
      })
    )
    .build();

    addLiquidityTx.sign(issuerKeypair);
    const result = await server.submitTransaction(addLiquidityTx);
    
    console.log('✅ Liquidity added successfully!');
    console.log(`🔗 Transaction Hash: ${result.hash}`);
    
    return { success: true, transactionHash: result.hash };
  } catch (error) {
    console.error('❌ Error adding liquidity:', error.message);
    return { success: false, error: error.message };
  }
}

// Main execution
async function main() {
  console.log('🧛‍♂️ DRACULA TOKEN - Liquidity Pool Manager');
  console.log('==========================================\n');

  // Check existing pools first
  const existingPools = await checkExistingPools();
  
  if (existingPools.length === 0) {
    // Create new pool
    const result = await createLiquidityPool();
    
    if (result.success) {
      console.log('\n🎉 Pool created! You can now add more liquidity or start trading.');
      console.log('\n📊 Pool Details:');
      console.log(`- Pair: DRACULA / PI`);
      console.log(`- Initial Price: ~0.0001 - 0.001 PI per DRACULA`);
      console.log(`- Fee: 0.30% (Stellar AMM standard)`);
    }
  } else {
    console.log('\n💡 Options:');
    console.log('1. Add more liquidity to existing pool');
    console.log('2. Create trading interface');
    console.log('3. Monitor pool performance');
  }
}

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}

module.exports = {
  createLiquidityPool,
  checkExistingPools,
  addLiquidity,
  DRACULA_ASSET,
  NATIVE_ASSET
};
