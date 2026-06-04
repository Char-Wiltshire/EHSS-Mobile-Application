import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme';
import { env } from '../config/env';

export default function DemoBanner() {
    if (!env.DEMO_MODE) return null;

    return (
        <View style={styles.banner}>
            <Ionicons name="information-circle" size={16} color={theme.colors.white} />
            <Text style={styles.text}>DEMO MODE - Using mock data only</Text>
        </View>
    );
}

const styles= StyleSheet.create({
    banner: {
        backgroundColor: theme.colors.offline,
        paddingVertical: 6,
        paddingHorizontal: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    text: {
        color: theme.colors.white,
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 0.5,
    },
});