import React, {
  useState,
  useEffect,
  useMemo,
  useCallback
} from 'react';

import { createRoot } from 'react-dom/client';

import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useLocation
} from 'react-router-dom';

import { supabase, isConfigured } from './supabase';

import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  Check,
  ChevronDown,
  CircleAlert,
  ClipboardList,
  DoorOpen,
  FileImage,
  Filter,
  Home,
  LogOut,
  Mail,
  Menu,
  Plus,
  ShieldCheck,
