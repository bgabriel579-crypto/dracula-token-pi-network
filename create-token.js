require('dotenv').config();
const StellarSDK = require('@stellar/stellar-sdk');

// Configuration
const server = new StellarSDK.Horizon.Server('https://api.testnet.minepi.com');
const NETWORK_PASSPHRASE = 'Pi Testnet';

// Validate environment variables
function validateConfig() {
    const required = ['ISSUER_SECRET_KEY', 'DISTRIBUTOR_SECRET_KEY', 'TOKEN_CODE', 'TOKEN_NAME', 'TOKEN_DESCRIPTION'];
    const missing = required.filter(key => !process.env[key]);
    
    if (missing.length > 0) {
        console.error('❌ Missing required environment variables:');
        missing.forEach(key => console.error(`   - ${key}`));
        console.error('\nPlease copy .env.example to .env and fill in the values.');
        process.exit(1);
    }
    
    if (process.env.TOKEN_CODE.length > 12) {
        console.error('❌ Token code must be 12 characters or less');
        process.exit(1);
    }
}

// Main token creation function
async function createToken() {
    try {
        console.log('🚀 Starting Pi Network token creation...\n');
        
        validateConfig();
        
        // Prepare keypairs
        const issuerKeypair = StellarSDK.Keypair.fromSecret(process.env.ISSUER_SECRET_KEY);
        const distributorKeypair = StellarSDK.Keypair.fromSecret(process.env.DISTRIBUTOR_SECRET_KEY);
        
        console.log(`📋 Token Configuration:`);
        console.log(`   Code: ${process.env.TOKEN_CODE}`);
        console.log(`   Name: ${process.env.TOKEN_NAME}`);
        console.log(`   Amount: ${process.env.TOKEN_AMOUNT || '1000000'}`);
        console.log(`   Issuer: ${issuerKeypair.publicKey()}`);
        console.log(`   Distributor: ${distributorKeypair.publicKey()}\n`);
        
        // Define token asset
        const customToken = new StellarSDK.Asset(process.env.TOKEN_CODE, issuerKeypair.publicKey());
        
        // Get base fee
        const response = await server.ledgers().order('desc').limit(1).call();
        const latestBlock = response.records[0];
        const baseFee = latestBlock.base_fee_in_stroops;
        
        // Step 1: Create trustline from distributor
        console.log('🔗 Step 1: Creating trustline...');
        const distributorAccount = await server.loadAccount(distributorKeypair.publicKey());
        
        const trustlineTransaction = new StellarSDK.TransactionBuilder(distributorAccount, {
            fee: baseFee,
            networkPassphrase: NETWORK_PASSPHRASE,
            timebounds: await server.fetchTimebounds(90),
        })
        .addOperation(StellarSDK.Operation.changeTrust({ 
            asset: customToken, 
            limit: undefined 
        }))
        .build();
        
        trustlineTransaction.sign(distributorKeypair);
        await server.submitTransaction(trustlineTransaction);
        console.log('✅ Trustline created successfully!\n');
        
        // Step 2: Mint tokens by sending from issuer to distributor
        console.log('🪙 Step 2: Minting tokens...');
        const issuerAccount = await server.loadAccount(issuerKeypair.publicKey());
        
        const paymentTransaction = new StellarSDK.TransactionBuilder(issuerAccount, {
            fee: baseFee,
            networkPassphrase: NETWORK_PASSPHRASE,
            timebounds: await server.fetchTimebounds(90),
        })
        .addOperation(
            StellarSDK.Operation.payment({
                destination: distributorKeypair.publicKey(),
                asset: customToken,
                amount: process.env.TOKEN_AMOUNT || '1000000',
            })
        )
        .build();
        
        paymentTransaction.sign(issuerKeypair);
        await server.submitTransaction(paymentTransaction);
        console.log('✅ Tokens minted successfully!\n');
        
        // Step 3: Set home domain if provided
        if (process.env.HOME_DOMAIN) {
            console.log('🌐 Step 3: Setting home domain...');
            const updatedIssuerAccount = await server.loadAccount(issuerKeypair.publicKey());
            
            const setOptionsTransaction = new StellarSDK.TransactionBuilder(updatedIssuerAccount, {
                fee: baseFee,
                networkPassphrase: NETWORK_PASSPHRASE,
                timebounds: await server.fetchTimebounds(90),
            })
            .addOperation(StellarSDK.Operation.setOptions({ 
                homeDomain: process.env.HOME_DOMAIN 
            }))
            .build();
            
            setOptionsTransaction.sign(issuerKeypair);
            await server.submitTransaction(setOptionsTransaction);
            console.log(`✅ Home domain set to: ${process.env.HOME_DOMAIN}\n`);
        }
        
        // Check final balances
        console.log('💰 Final balances:');
        const updatedDistributorAccount = await server.loadAccount(distributorKeypair.publicKey());
        updatedDistributorAccount.balances.forEach((balance) => {
            if (balance.asset_type === 'native') {
                console.log(`   Pi Balance: ${balance.balance}`);
            } else {
                console.log(`   ${balance.asset_code} Balance: ${balance.balance}`);
            }
        });
        
        console.log('\n🎉 Token creation completed successfully!');
        console.log('\n📝 Next steps:');
        console.log('1. Host the pi.toml file at: https://yourdomain.com/.well-known/pi.toml');
        console.log('2. Make sure your token image is accessible via HTTPS');
        console.log('3. Wait for Pi Server to scan and verify your token');
        console.log('4. Your token will appear in Pi Wallet once verified');
        
    } catch (error) {
        console.error('❌ Error during token creation:', error.message);
        if (error.response && error.response.data && error.response.data.extras) {
            console.error('Transaction result:', error.response.data.extras.result_codes);
        }
        process.exit(1);
    }
}

// Run the script
if (require.main === module) {
    createToken();
}

module.exports = { createToken };
