import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../components/theme';
import { useLanguages } from './LanguageContext';
import { LANGUAGES } from './i18n';
import { overlay } from 'react-native-paper';

export default function LanguageSelector({ visible, onClose }) {
    const { language, changeLanguage } = useLanguage();

    const handleSelectLanguage = async (lang) => {
        await changeLanguage(lang);
        onClose();
    };

    return (
        <Modal
            visible={visible}
            animationType='slide'
            transparent={true}
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                <View style={styles.modal}>
                    <View style={styles.header}>
                        <Text style={styles.headerTitle}>Select Language</Text>
                        <TouchableOpacity onPress={onClose}>
                            <Ionicons name="close" size={24} color={theme.colors.textDark}/>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.body}>
                        <TouchableOpacity
                            style={[
                                styles.languageOption,
                                language === LANGUAGES.ENGLISH && styles.languageOptionActive,
                            ]}
                            onPress={() => handleSelectLanguage(LANGUAGES.ENGLISH)}
                        >
                            <View style={styles.languageInfo}>
                                <Text style={styles.languageFlag}>us</Text>
                                <View style={styles.languageText}>
                                    <Text style={styles.languageName}>English</Text>
                                    <Text style={styles.languageNative}>English</Text>
                                </View>
                            </View>
                            {language === LANGUAGES.ENGLISH && (
                                <Ionicons name='checkmark-circle' size={24} color={theme.colors.primary} />
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[
                                styles.languageOption,
                                language === LANGUAGES.FILIPINO && styles.languageOptionActive,
                            ]}
                            onPress={() => handleSelectLanguage(LANGUAGES.FILIPINO)}
                        >
                            <View style={styles.languageInfo}>
                                <Text style={styles.languageFlag}>ph</Text>
                                <View style={styles.languageText}>
                                    <Text style={styles.languageName}>Filipino</Text>
                                    <Text style={styles.languageNative}>Tagalog</Text>
                                </View>
                            </View>
                            {language === LANGUAGES.FILIPINO && (
                                <Ionicons name="checkmark-circle" size={24} color={theme.colors.primary} />
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
}

const styles= StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0, 5)',
        justifyContent: 'flex-end',
    },
    modal: {
        backgroundColor: theme.colors.white,
        borderTopLeftRadius: theme.radius.lg,
        borderTopRightRadius: theme.radius.lg,
        paddingBottom: 40,
    },
    header: {
        flexDirection: 'row',
        alignItem: 'center',
        justifyContent: 'space-between',
        padding: theme.spacing.lg,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    headerTitle: {
        fontSize: theme.fontSize.title,
        fontWeight: '700',
        color: theme.colors.textDark,
    },
    body: {
        padding: theme.spacing.lg,
        gap: theme.spacing.sm,
    },
    languageOption: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: theme.spacing.md,
        backgroundColor: theme.colors.background,
        borderRadius: theme.radius.md,
        borderWidth: 2,
        borderColor: 'transparent',
    },
    languageOptionActive: {
        borderColor: theme.colors.primary,
        backgroundColor: theme.colors.lightBlue,
    },
    languageInfo: {
        flexDirection: 'row',
        alignItem: 'center',
        gap: theme.spacing.md,
    },
    languageFlag: {
        fontSize: 32,
    },
    languageText: {
        gap: 2,
    },
    languageName: {
        fontSize: theme.fontSize.subtitle,
        fontWeight: '700',
        color: theme.colors.textDark,
    },
    languageNative: {
        fontSize: theme.fontSize.small,
        color: theme.colors.textMuted,
    },
});