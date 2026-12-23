import React, { useCallback, useEffect, useRef, useState } from 'react';

const valuesEqual = (left: unknown, right: unknown): boolean => {
    try {
        return JSON.stringify(left) === JSON.stringify(right);
    } catch {
        return false;
    }
};

export function useSessionStorage<T,>(key: string, initialValue: T): [T, React.Dispatch<React.SetStateAction<T>>] {
    const [storedValue, setStoredValue] = useState<T>(() => {
        try {
            const item = window.sessionStorage.getItem(key);
            return item ? JSON.parse(item) : initialValue;
        } catch (error) {
            console.error(error);
            return initialValue;
        }
    });

    const valueRef = useRef(storedValue);
    valueRef.current = storedValue;

    useEffect(() => {
        try {
            if (window.sessionStorage.getItem(key) !== null) return;
            const legacyValue = window.localStorage.getItem(key);
            if (legacyValue === null) return;
            const parsed = JSON.parse(legacyValue);
            window.sessionStorage.setItem(key, JSON.stringify(parsed));
            window.localStorage.removeItem(key);
            valueRef.current = parsed;
            setStoredValue(parsed);
        } catch (error) {
            console.error('Failed to migrate session storage value', error);
        }
    }, [key]);

    const setValue = useCallback((value: T | ((val: T) => T)) => {
        try {
            const currentVal = valueRef.current;
            const nextValue = value instanceof Function ? value(currentVal) : value;
            if (valuesEqual(currentVal, nextValue)) return;
            window.sessionStorage.setItem(key, JSON.stringify(nextValue));
            valueRef.current = nextValue;
            setStoredValue(nextValue);
        } catch (error) {
            console.error(error);
            window.dispatchEvent(new CustomEvent('gallery-storage-error', { detail: { key, error } }));
        }
    }, [key]);

    return [storedValue, setValue];
}
