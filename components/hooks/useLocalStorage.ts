import React, { useCallback, useEffect, useRef, useState } from 'react';

const valuesEqual = (left: unknown, right: unknown): boolean => {
    try {
        return JSON.stringify(left) === JSON.stringify(right);
    } catch {
        return false;
    }
};

export function useLocalStorage<T,>(key: string, initialValue: T): [T, React.Dispatch<React.SetStateAction<T>>] {
    const [storedValue, setStoredValue] = useState<T>(() => {
        try {
            const item = window.localStorage.getItem(key);
            return item ? JSON.parse(item) : initialValue;
        } catch (error) {
            console.error(error);
            return initialValue;
        }
    });

    const valueRef = useRef(storedValue);
    valueRef.current = storedValue;
    const initialValueRef = useRef(initialValue);

    const setValue = useCallback((value: T | ((val: T) => T)) => {
        try {
            let currentVal = valueRef.current;
            const item = window.localStorage.getItem(key);
            if (item !== null) {
                try {
                    currentVal = JSON.parse(item);
                } catch (error) {
                    console.error('Failed to parse localStorage item in useLocalStorage', error);
                }
            }

            const nextValue = value instanceof Function ? value(currentVal) : value;

            if (valuesEqual(currentVal, nextValue)) {
                if (!valuesEqual(valueRef.current, nextValue)) {
                    valueRef.current = nextValue;
                    setStoredValue(nextValue);
                }
                return;
            }

            window.localStorage.setItem(key, JSON.stringify(nextValue));
            valueRef.current = nextValue;
            setStoredValue(nextValue);
            window.dispatchEvent(new CustomEvent('gallery-local-change', { detail: { key } }));
        } catch (error) {
            console.error(error);
            window.dispatchEvent(new CustomEvent('gallery-storage-error', { detail: { key, error } }));
        }
    }, [key]);

    useEffect(() => {
        const handleStorageChange = (event: StorageEvent) => {
            if (event.key !== key) return;
            if (event.newValue === null) {
                const nextValue = initialValueRef.current;
                valueRef.current = nextValue;
                setStoredValue(nextValue);
                window.dispatchEvent(new CustomEvent('gallery-local-change', { detail: { key, fromStorage: true } }));
                return;
            }
            try {
                const nextValue = JSON.parse(event.newValue);
                valueRef.current = nextValue;
                setStoredValue(nextValue);
                window.dispatchEvent(new CustomEvent('gallery-local-change', { detail: { key, fromStorage: true } }));
            } catch (error) {
                console.error('Failed to parse storage event value', error);
            }
        };
        window.addEventListener('storage', handleStorageChange);
        const handleExternalChange = (event: Event) => {
            const detail = (event as CustomEvent<{ key?: string }>).detail;
            if (detail?.key !== key) return;
            try {
                const item = window.localStorage.getItem(key);
                if (item === null) {
                    const nextValue = initialValueRef.current;
                    if (!valuesEqual(valueRef.current, nextValue)) {
                        valueRef.current = nextValue;
                        setStoredValue(nextValue);
                    }
                    return;
                }
                const nextValue = JSON.parse(item);
                if (valuesEqual(valueRef.current, nextValue)) return;
                valueRef.current = nextValue;
                setStoredValue(nextValue);
            } catch (error) {
                console.error('Failed to apply external storage change', error);
            }
        };
        window.addEventListener('gallery-local-change', handleExternalChange);
        return () => {
            window.removeEventListener('storage', handleStorageChange);
            window.removeEventListener('gallery-local-change', handleExternalChange);
        };
    }, [key]);

    return [storedValue, setValue];
}
