import React, {createContext, useState, useEffect, useContext, Children} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {t, LANGUAGES} from './i18n';

const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
    const [language, setLanguage] = useState(LANGUAGES.ENGLISH);
    const[loading, setLoading] = useState(true);

    useEffect(() => {
        loadLanguages();
    }, []);

    const loadLanguages = async () => {
        try {
            const savedLang = await AsyncStorage.getItem('app_language');
            if (savedLang) {
                setLanguage(savedLang);
            }
        } catch (error) {
            console.error('Error loading language:', error);
        } finally {
            setLoading(false);
        }
    };

    const changeLanguage = async (newLang) => {
        try {
            await AsyncStorage.setItem('app_language', newLang);
            setLanguage(newLang);
        } catch (error) {
            console.error('Error saving language:', error);
        }
    };

    const translate = (key) => t(key, language);

    return (
        <LanguageContext.Provider
            value={{
                language,
                changeLanguage,
                t: translate,
                loading,
            }}
        >
            {children}
        </LanguageContext.Provider>
    );
};

export const useLanguage = () => {
    const context = useContext(LanguageContext);
    if(!context) {
        throw new Error ('useLanguage must be used within a LanguageProvider');
    }
    return context;
};