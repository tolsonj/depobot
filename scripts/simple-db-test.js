#!/usr/bin/env node

/**
 * Simple database connection test
 */

require('dotenv').config();
const { Client } = require('pg');

async function simpleDbTest() {
    console.log('🧪 Simple Database Connection Test...\n');

    const client = new Client({
        host: '127.0.0.1',
        port: 5432,
        database: 'depobot',
        user: 'n8n',
        password: 'n8n',
    });

    try {
        console.log('📡 Connecting to database...');
        await client.connect();
        console.log('✅ Connected successfully');

        console.log('📝 Testing simple query...');
        const result = await client.query('SELECT 1 as test');
        console.log('✅ Query result:', result.rows[0]);

        console.log('📝 Testing table access...');
        const tableResult = await client.query('SELECT COUNT(*) as count FROM approved_domains');
        console.log('✅ Table count:', tableResult.rows[0].count);

        console.log('📝 Testing insert...');
        const insertResult = await client.query(
            "INSERT INTO approved_domains (domain_name, status, description) VALUES ('simple-test.com', 'Active', 'Simple test') RETURNING id"
        );
        console.log('✅ Insert successful, ID:', insertResult.rows[0].id);

        console.log('📝 Testing select...');
        const selectResult = await client.query("SELECT * FROM approved_domains WHERE domain_name = 'simple-test.com'");
        console.log('✅ Select successful, found:', selectResult.rows.length, 'rows');

        console.log('📝 Testing delete...');
        const deleteResult = await client.query("DELETE FROM approved_domains WHERE domain_name = 'simple-test.com'");
        console.log('✅ Delete successful, deleted:', deleteResult.rowCount, 'rows');

        console.log('\n✅ All simple database tests passed!');

    } catch (error) {
        console.error('❌ Database test failed:', error.message);
        console.error('Stack:', error.stack);
    } finally {
        await client.end();
    }
}

simpleDbTest().catch(console.error);
