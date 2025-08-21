#!/usr/bin/env node

/**
 * Minimal test for ApprovedDomain model
 */

require('dotenv').config();
const ApprovedDomain = require('../models/ApprovedDomain');

async function testApprovedDomain() {
    console.log('🧪 Testing ApprovedDomain Model...\n');

    try {
        const approvedDomainModel = new ApprovedDomain();

        console.log('📝 Creating test domain...');
        const testDomain = await approvedDomainModel.create({
            domain_name: 'minimal-test.com',
            status: 'Active',
            description: 'Minimal test domain'
        });
        console.log('✅ Created test domain:', testDomain.domain_name);

        console.log('📝 Retrieving test domain...');
        const retrievedDomain = await approvedDomainModel.getById(testDomain.id);
        console.log('✅ Retrieved domain:', retrievedDomain.domain_name);

        console.log('📝 Cleaning up...');
        await approvedDomainModel.delete(testDomain.id);
        console.log('✅ Deleted test domain');

        console.log('\n✅ ApprovedDomain model test completed successfully!');

    } catch (error) {
        console.error('❌ ApprovedDomain test failed:', error.message);
        console.error('Stack:', error.stack);
    }
}

testApprovedDomain().catch(console.error);
