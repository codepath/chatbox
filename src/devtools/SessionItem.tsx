import React, { useEffect, useRef } from 'react';
import './App.css';
import {
    ListItemText, ListItemAvatar, MenuItem, Divider,
    Avatar, IconButton, Button, TextField, Popper, Fade, Typography, ListItemIcon,
    Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import { Session } from './types'
import FileCopyIcon from '@mui/icons-material/FileCopy';
import EditIcon from '@mui/icons-material/Edit';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import ChatBubbleOutlineOutlinedIcon from '@mui/icons-material/ChatBubbleOutlineOutlined';
import MoreHorizOutlinedIcon from '@mui/icons-material/MoreHorizOutlined';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import StyledMenu from './StyledMenu';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const { useState } = React

export interface Props {
    session: Session
    selected: boolean
    switchMe: () => void
    deleteMe: () => void
    copyMe: () => void
    editMe: () => void
    addToast: (content: string) => void
}

export default function SessionItem(props: Props) {
    const { session, selected, switchMe, deleteMe, copyMe, editMe, addToast } = props
    const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
    const open = Boolean(anchorEl);
    const [confirmDeleteOpen, setConfirmDeleteOpen] = React.useState(false);
    const dragStartedRef = React.useRef(false);
    const clickPositionRef = React.useRef<{ x: number; y: number } | null>(null);
    const buttonRef = React.useRef<HTMLElement | null>(null);

    const handleClick = (event: React.MouseEvent<HTMLElement>) => {
        // Prevent click from propagating to parent MenuItem
        event.stopPropagation();
        event.preventDefault();
    };

    const handleClose = () => {
        setAnchorEl(null);
    };

    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: session.id });

    // Create custom listeners that track drag vs click
    const customListeners = React.useMemo(() => {
        if (!listeners) return {};
        
        const originalOnMouseDown = listeners.onMouseDown;
        const originalOnTouchStart = listeners.onTouchStart;

        return {
            ...listeners,
            onMouseDown: (e: React.MouseEvent) => {
                // Prevent this from bubbling to parent MenuItem
                e.stopPropagation();

                dragStartedRef.current = false;
                clickPositionRef.current = { x: e.clientX, y: e.clientY };

                // Track mouse move to detect drag
                const handleMouseMove = (moveEvent: MouseEvent) => {
                    if (clickPositionRef.current) {
                        const dx = moveEvent.clientX - clickPositionRef.current.x;
                        const dy = moveEvent.clientY - clickPositionRef.current.y;
                        const distance = Math.sqrt(dx * dx + dy * dy);

                        // If moved more than 5px, consider it a drag
                        if (distance > 5) {
                            dragStartedRef.current = true;
                        }
                    }
                };

                const cleanup = () => {
                    document.removeEventListener('mousemove', handleMouseMove);
                    document.removeEventListener('mouseup', cleanup);

                    // On mouse up, if no drag occurred, open menu
                    const wasClick = !dragStartedRef.current;
                    dragStartedRef.current = false;
                    clickPositionRef.current = null;

                    if (wasClick && buttonRef.current) {
                        setAnchorEl(buttonRef.current);
                    }
                };

                document.addEventListener('mousemove', handleMouseMove);
                document.addEventListener('mouseup', cleanup);

                if (originalOnMouseDown) {
                    originalOnMouseDown(e);
                }
            },
            onTouchStart: (e: React.TouchEvent) => {
                // Prevent this from bubbling to parent MenuItem
                e.stopPropagation();

                dragStartedRef.current = false;
                if (e.touches[0]) {
                    clickPositionRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
                }

                if (originalOnTouchStart) {
                    originalOnTouchStart(e);
                }
            },
        };
    }, [listeners]);

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    };

    return (
        <MenuItem
            ref={setNodeRef}
            style={style}
            key={session.id}
            selected={selected}
            onClick={() => switchMe()}
        >
            <ListItemIcon>
                <IconButton><ChatBubbleOutlineOutlinedIcon fontSize="small" /></IconButton>
            </ListItemIcon>
            <ListItemText>
                <Typography variant="inherit" noWrap>
                    {session.name}
                </Typography>
            </ListItemText>
            <IconButton 
                ref={(el) => { buttonRef.current = el; }}
                {...attributes} 
                {...customListeners} 
                onClick={handleClick}
            >
                <MoreHorizOutlinedIcon />
            </IconButton>
            <StyledMenu
                MenuListProps={{
                    'aria-labelledby': 'long-button',
                }}
                anchorEl={anchorEl}
                open={open}
                onClose={handleClose}
            >
                <MenuItem key={session.id + 'edit'} onClick={(e) => {
                    e.stopPropagation();
                    editMe()
                    handleClose()
                }} disableRipple>
                    <EditIcon />
                    Rename
                </MenuItem>

                <MenuItem key={session.id + 'copy'} onClick={(e) => {
                    e.stopPropagation();
                    copyMe()
                    handleClose()
                }} disableRipple>
                    <FileCopyIcon fontSize='small' />
                    Copy
                </MenuItem>

                <Divider sx={{ my: 0.5 }} />

                <MenuItem key={session.id + 'del'} onClick={(e) => {
                    e.stopPropagation();
                    setAnchorEl(null)
                    handleClose()
                    setConfirmDeleteOpen(true)
                }} disableRipple
                >
                    <DeleteForeverIcon />
                    Delete
                </MenuItem>

            </StyledMenu>

            <Dialog
                open={confirmDeleteOpen}
                onClose={() => setConfirmDeleteOpen(false)}
                aria-labelledby="delete-dialog-title"
                aria-describedby="delete-dialog-description"
            >
                <DialogTitle id="delete-dialog-title">
                    Delete Chat Session?
                </DialogTitle>
                <DialogContent>
                    <DialogContentText id="delete-dialog-description">
                        Are you sure you want to delete "{session.name}"? This action cannot be undone.
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteOpen(false);
                    }} color="primary">
                        Cancel
                    </Button>
                    <Button
                        onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            setConfirmDeleteOpen(false)
                            deleteMe()
                            addToast(`Deleted session: ${session.name}`)
                        }}
                        color="error"
                        variant="contained"
                        autoFocus
                    >
                        Delete
                    </Button>
                </DialogActions>
            </Dialog>
        </MenuItem>
    )
}
