import React from 'react';
import {trackSectionError} from '@services/analytics';

/**
 * Error boundary around one section: if it throws, that section disappears
 * and the rest of the screen keeps working. Reset when the section changes.
 */
export class SectionBoundary extends React.Component {
  state = {failed: false};

  static getDerivedStateFromError() {
    return {failed: true};
  }

  componentDidCatch(error) {
    const {screen, section} = this.props;
    trackSectionError(screen, section, error?.message);
    if (__DEV__) {
      console.warn(`[sdui] ${screen}/${section.id} crashed:`, error);
    }
  }

  componentDidUpdate(prev) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) {
      this.setState({failed: false});
    }
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
